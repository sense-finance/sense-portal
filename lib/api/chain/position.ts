import BigNumber from "bignumber.js";
import { ethers } from "ethers";

import { dayjs } from "@/lib/dayjs";
import { getContract, getContractByAddressAndAbi, getContractBuilder } from "@/lib/contracts";
import {
  SeriesWithPool,
  SeriesInitialized,
  YT,
  PT,
  LPShare,
  SwapKind,
  Pool,
  ApyDetails,
  Portfolio,
  RLVShare,
} from "@/types/models";
import { ONE_YEAR_SECONDS, BASE_PRECISION } from "@/lib/constants";
import { bnToEthers, ethersToBn } from "@/lib/bignumber";
import {
  Position as GraphPosition,
  PTPosition,
  YTPosition,
  LpSharePosition,
  RLVPosition,
} from "@/lib/api/graph";
import { graphApi, yieldApi, chainApi } from "@/lib/api";
import { getNetwork } from "@/lib/network";
import { calculatePoolApy } from "./pool";
import { calculateRlvApy, getRLVTargetDuration } from "./rlv";
import globalLog from "@/lib/logger";
import type { ProjectedReward, RewardToken } from "@/types/models";

const log = globalLog.getLogger("api/chain/position.ts");

export function calculateYieldUntilMaturity(apy: number, maturity: dayjs.Dayjs): number {
  const timeToMaturity = maturity.diff(dayjs(), "s");
  // We are past maturity.
  if (timeToMaturity < 0) return 0;

  const _t = timeToMaturity / ONE_YEAR_SECONDS;
  return (1 + apy / 100) ** _t;
}

export async function getTargetPerPT(space: ethers.Contract, pool: Pool): Promise<BigNumber> {
  const impliedRate = pool.pTBalance
    .plus(pool.lpShareTotalSupply)
    .div(pool.targetBalance.times(pool.initScale))
    .minus(1);
  return space
    .getPriceFromImpliedRate(bnToEthers(impliedRate, BASE_PRECISION))
    .then((res) => ethersToBn(res, BASE_PRECISION));
}

export async function swapTargetForPT(
  series: SeriesInitialized,
  pool: Pool,
  amount: BigNumber,
  swapKind: SwapKind = SwapKind.GIVEN_IN
): Promise<BigNumber | null> {
  const [vault, space] = await Promise.all([
    getContract("Vault"),
    getContractByAddressAndAbi(pool.address, "Space"),
  ]);
  const { balances, tokens } = await vault.getPoolTokens(pool.poolId);
  const tIndex = tokens.findIndex((t: string) => t.toLowerCase() === series.target.toLowerCase());
  const swappedOut = await onSwap(
    space,
    swapKind,
    pool.poolId,
    bnToEthers(amount, series.decimals),
    series.target,
    series.pt,
    balances[tIndex],
    balances[1 - tIndex]
  );
  return swappedOut ? ethersToBn(swappedOut, series.decimals) : null;
}

export async function swapPTForTarget(
  series: SeriesInitialized,
  pool: Pool,
  amount: BigNumber,
  swapKind: SwapKind = SwapKind.GIVEN_IN
): Promise<BigNumber | null> {
  const [vault, space] = await Promise.all([
    getContract("Vault"),
    getContractByAddressAndAbi(pool.address, "Space"),
  ]);
  const { balances, tokens } = await vault.getPoolTokens(pool.poolId);
  const tIndex = tokens.findIndex((t: string) => t.toLowerCase() === series.target.toLowerCase());
  const swappedOut = await onSwap(
    space,
    swapKind,
    pool.poolId,
    bnToEthers(amount, series.decimals),
    series.pt,
    series.target,
    balances[1 - tIndex],
    balances[tIndex]
  );
  return swappedOut ? ethersToBn(swappedOut, series.decimals) : null;
}

// Get Principal Token price. Returns `undefined` if there is insufficient liquidity to
// calculate the price.
async function onSwap(
  space: ethers.Contract,
  swapKind: SwapKind,
  poolId: string,
  amount: ethers.BigNumber,
  tokenIn: string,
  tokenOut: string,
  poolInBalance: ethers.BigNumber,
  poolOutBalance: ethers.BigNumber,
  opts: { blockTag?: number } = {}
): Promise<ethers.BigNumber | null> {
  try {
    const request = {
      kind: swapKind,
      tokenIn: tokenIn,
      tokenOut: tokenOut,
      amount,
      poolId,
      // Space doesn't directly use any of the following data from `SwapRequest`,
      // so the values don't matter as much, but we need to fill them so that
      // ethers can encode the params correctly
      lastChangeBlock: 0,
      from: ethers.constants.AddressZero,
      to: ethers.constants.AddressZero,
      userData: "0x",
    };
    const swappedAmount = await space.callStatic.onSwap(request, poolInBalance, poolOutBalance, opts);
    if (swappedAmount.gt(poolOutBalance)) return null;
    return swappedAmount;
  } catch (e) {
    log.error("onSwap failed with error:", e);
    return null;
  }
}

function getAnnualDiscountRate(pv: number, fv: number, t: number): number {
  return (fv / pv) ** (1 / t) - 1;
}

export function getImpreciseImpliedRate(pv: BigNumber, fv: BigNumber, maturity: dayjs.Dayjs): BigNumber {
  return new BigNumber(
    getAnnualDiscountRate(pv.toNumber(), fv.toNumber(), (maturity.unix() - dayjs().unix()) / ONE_YEAR_SECONDS)
  ).times(100);
}

interface SeriesWithData extends SeriesWithPool {
  scale: BigNumber;
  pool: {
    targetPerPT: BigNumber;
  } & SeriesWithPool["pool"];
}

export async function getPortfolio(
  address: string,
  targetName?: string,
  maturity?: dayjs.Dayjs
): Promise<Portfolio> {
  const [adapterBuilder, spaceBuilder, tokenBuilder, ytBuilder, portfolio] = await Promise.all([
    getContractBuilder("BaseAdapter"),
    getContractBuilder("Space"),
    getContractBuilder("Token"),
    getContractBuilder("YT"),
    graphApi.getPortfolio(getNetwork(), address, targetName, maturity?.unix()),
  ]);

  const { lpsharePositions, ptpositions, ytpositions, rlvPositions } = portfolio;
  const positions = [...lpsharePositions, ...ptpositions, ...ytpositions, ...rlvPositions];

  const seriesMap = new Map<string, GraphPosition["series"]>();
  for (const position of positions) {
    if (seriesMap.has(position.series.pt)) continue;
    seriesMap.set(position.series.pt, position.series);
  }

  const seriesList = Array.from(seriesMap.values());
  const _latestRates = yieldApi.getLatestRates(seriesList.map((s) => s.targetName));
  const _latestPricesUSD = yieldApi.getLatestPrices(seriesList.map((s) => s.underlying));
  const _seriesData = Promise.all(
    seriesList.map(async (series) => {
      const scale = adapterBuilder(series.adapter)
        .callStatic.scale()
        .then((s) => ethersToBn(s, BASE_PRECISION));
      const adapterBalance = tokenBuilder(series.target).balanceOf(series.adapter);
      const pool = series.pool;
      const impliedRate = pool.pTBalance
        .plus(pool.lpShareTotalSupply)
        .div(pool.targetBalance.times(pool.initScale))
        .minus(1);
      const space = spaceBuilder(series.pool.address);
      const targetPerPT = space.callStatic
        .getPriceFromImpliedRate(bnToEthers(impliedRate, BASE_PRECISION))
        .then((res) => ethersToBn(res, BASE_PRECISION));
      return Promise.all([scale, targetPerPT, adapterBalance]).then(
        ([scale, targetPerPT, adapterBalance]) => ({
          ...series,
          scale,
          adapterBalance: ethersToBn(adapterBalance, series.decimals),
          pool: {
            ...series.pool,
            targetPerPT,
          },
        })
      );
    })
  ).then((res) =>
    res.reduce<{ [pt: string]: typeof res[number] }>((acc, data) => ({ ...acc, [data.pt]: data }), {})
  );

  const _lpShares = Promise.all(
    lpsharePositions.map(async (position) => {
      const balance = await tokenBuilder(position.series.pool.address).balanceOf(address);
      return {
        ...position,
        balance: ethersToBn(balance, position.series.pool.decimals),
      };
    })
  );

  const _yts = Promise.all(
    ytpositions.map(async (position) => {
      const [_balance, accruedYield, yieldData] = await Promise.all([
        tokenBuilder(position.series.yt).balanceOf(address),
        ytBuilder(position.series.yt, true)
          .callStatic.collect()
          .catch(() => undefined),
        yieldApi.getYieldData(position.series.targetName),
      ]);
      const balance = ethersToBn(_balance, position.series.decimals);

      const [rewardTokensWithAccruedAmount, projectedRewards] = await Promise.all([
        yieldData?.rewardTokens
          ? chainApi.getAccruedRewards(yieldData.rewardTokens, address, position.series)
          : null,
        yieldData?.rewardTokens
          ? chainApi.getProjectedRewards(yieldData.rewardTokens, balance, position.series)
          : null,
      ]);

      return {
        ...position,
        balance,
        accruedYield: accruedYield ? ethersToBn(accruedYield, position.series.decimals) : new BigNumber(0),
        rewardTokens: rewardTokensWithAccruedAmount ?? yieldData?.rewardTokens ?? null,
        projectedRewards,
        apyDetails: yieldData?.apyDetails ?? null,
      };
    })
  );

  const _pts = Promise.all(
    ptpositions.map(async (position) => {
      const balance = await tokenBuilder(position.series.pt).balanceOf(address);
      return {
        ...position,
        balance: ethersToBn(balance, position.series.decimals),
      };
    })
  );

  const uniqueRlvs = [...new Set(rlvPositions.map((p) => p.rlv.id))] as const;
  const _rlvs = Promise.all(
    uniqueRlvs
      .map((rlv) => {
        // For any two positions with the same rlv, the data we are fetching is the same
        const position = rlvPositions.find((p) => p.rlv.id === rlv);
        if (!position) throw new Error("No position found for rlv"); // Should never happen

        return position;
      })
      .map(async (position) => {
        const [balance, lpShareBalance, ytBalance, totalSupply, targetDuration] = await Promise.all([
          tokenBuilder(position.rlv.id).balanceOf(address),
          tokenBuilder(position.series.pool.address).balanceOf(position.rlv.id),
          tokenBuilder(position.series.yt).balanceOf(position.rlv.id),
          tokenBuilder(position.rlv.id).totalSupply(),
          getRLVTargetDuration(position.rlv.id),
        ]);

        return {
          id: position.rlv.id,
          balance: ethersToBn(balance, position.series.decimals),
          totalSupply: ethersToBn(totalSupply, position.series.decimals),
          targetDuration,
          rlvYTBalance: ethersToBn(ytBalance, position.series.decimals),
          rlvLPSharesBalance: ethersToBn(lpShareBalance, position.series.pool.decimals),
        };
      })
  );

  const [lpShares, yts, pts, rlvData, latestRates, latestPrices, seriesData] = await Promise.all([
    _lpShares,
    _yts,
    _pts,
    _rlvs,
    _latestRates,
    _latestPricesUSD,
    _seriesData,
  ]);

  const rlvMap = new Map(rlvData.map((p) => [p.id, p]));
  const rlvs = rlvPositions.map((position) => ({
    ...position,
    // We know this won't be undefined, so we can cast safely.
    ...(rlvMap.get(position.rlv.id) as typeof rlvData[number]),
  }));

  function augmentPosition<P extends { series: { targetName: string; underlyingName: string; pt: string } }>(
    p: P
  ): P & { apy?: number; targetPrice: number; underlyingPriceUSD: number } {
    return {
      ...p,
      apy: latestRates[p.series.targetName]?.apyBase,
      targetPrice: new BigNumber(latestPrices[p.series.underlyingName])
        .times(seriesData[p.series.pt].scale)
        .toNumber(),
      underlyingPriceUSD: latestPrices[p.series.underlyingName],
    };
  }

  return {
    yt: yts.filter((p) => p.balance?.gt(0)).map((p) => toYT(augmentPosition(p), seriesData[p.series.pt])),
    pt: pts.filter((p) => p.balance?.gt(0)).map((p) => toPT(augmentPosition(p), seriesData[p.series.pt])),
    lpshare: lpShares
      .filter((p) => p.balance?.gt(0))
      .map((p) => toLPShare(augmentPosition(p), seriesData[p.series.pt])),
    rlv: rlvs
      .filter((p) => p.balance?.gt(0))
      .map((p) => toRLVShare(augmentPosition(p), seriesData[p.series.pt])),
    activeSeries: portfolio.activeSeries.map((s) => ({
      ...s,
      targetPrice: new BigNumber(latestPrices[s.underlyingName]).times(seriesData[s.pt].scale),
      adapterBalance: seriesData[s.pt].adapterBalance,
    })),
    settledSeries: portfolio.settledSeries.map((s) => ({
      ...s,
      targetPrice: new BigNumber(latestPrices[s.underlyingName]).times(seriesData[s.pt].scale),
      adapterBalance: seriesData[s.pt].adapterBalance,
    })),
  };
}

function toYT(
  yt: YTPosition & {
    accruedYield: BigNumber;
    balance: BigNumber;
    apy?: number;
    underlyingPriceUSD?: number;
    rewardTokens: RewardToken[] | null;
    projectedRewards: ProjectedReward[] | null;
    apyDetails: ApyDetails | null;
  },
  series: SeriesWithData
): YT {
  const { balance, underlyingPriceUSD, collected, apy, apyDetails, rewardTokens, projectedRewards } = yt;
  const accruedYield = yt.accruedYield;
  const purchasePriceInUnderlying = new BigNumber(yt.purchasePriceInUnderlying);
  const sellPriceInUnderlying = new BigNumber(yt.sellPriceInUnderlying);

  const underlyingPerPT = series.pool.targetPerPT.times(series.scale);
  const underlyingPerYT = underlyingPerPT && new BigNumber(1).minus(underlyingPerPT);
  const targetPerYT = underlyingPerYT.div(series.scale);
  const totalPricePurchasedInUnderlying = new BigNumber(yt.purchasePriceInUnderlying).minus(
    new BigNumber(yt.sellPriceInUnderlying)
  );
  const costBasis = totalPricePurchasedInUnderlying.minus(new BigNumber(collected));
  const isMatured = series.maturity.isBefore(dayjs());
  const positionInTarget = isMatured ? accruedYield : targetPerYT.times(balance).plus(accruedYield);
  const positionInUnderlying = positionInTarget.times(series.scale);
  const positionWithRewards =
    underlyingPriceUSD && rewardTokens
      ? rewardTokens.reduce((acc, { accrued, priceUsd }) => {
          const rewardInUnderlying =
            accrued && priceUsd ? accrued.times(priceUsd).div(underlyingPriceUSD) : new BigNumber(0);
          return acc.plus(rewardInUnderlying);
        }, positionInUnderlying)
      : null;

  const position = positionWithRewards ?? positionInUnderlying;
  const futurePosition =
    apy !== undefined
      ? position.times(calculateYieldUntilMaturity(apy, series.maturity))
      : new BigNumber(NaN);

  const avgProfit = position
    .div(balance)
    .div(purchasePriceInUnderlying.div(yt.totalAmount))
    .minus(1)
    .times(100);
  const futureAvgProfit = futurePosition
    .div(balance)
    .div(purchasePriceInUnderlying.div(yt.totalAmount))
    .minus(1)
    .times(100);

  return {
    kind: "yt",
    position,
    futurePosition,
    totalAmount: new BigNumber(yt.totalAmount),
    costBasis,
    avgProfit,
    futureAvgProfit,
    hasTransfers: yt.hasTransfers,
    series,
    impliedApy: series.pool.impliedRate,
    accruedYieldInTarget: accruedYield,
    accruedYieldInUnderlying: accruedYield.times(series.scale),
    balance,
    address: series.yt,
    underlyingPriceUSD,
    apy,
    apyDetails,
    rewardTokens,
    projectedRewards,
    purchasePriceInUnderlying,
    sellPriceInUnderlying,
  };
}

function toPT(
  pt: PTPosition & { balance: BigNumber; apy?: number; underlyingPriceUSD?: number },
  series: SeriesWithData
): PT {
  const { balance, apy, underlyingPriceUSD } = pt;
  const amountRedeemedUnderlying = new BigNumber(pt.redeemed);
  const purchasePriceInUnderlying = new BigNumber(pt.purchasePriceInUnderlying);
  const sellPriceInUnderlying = new BigNumber(pt.sellPriceInUnderlying);
  const totalPricePurchasedInUnderlying = purchasePriceInUnderlying
    .minus(sellPriceInUnderlying)
    .minus(amountRedeemedUnderlying);
  const totalSellPriceInUnderlying =
    series.pool.targetPerPT?.times(balance).times(series.scale) ?? new BigNumber(0);
  const avgProfit = totalSellPriceInUnderlying
    .div(balance)
    .div(purchasePriceInUnderlying.div(pt.totalAmount))
    .minus(1)
    .times(100);

  return {
    kind: "pt",
    position: totalSellPriceInUnderlying,
    futurePosition: balance,
    impliedApy: series.pool.impliedRate,
    costBasis: totalPricePurchasedInUnderlying,
    totalAmount: new BigNumber(pt.totalAmount),
    hasTransfers: pt.hasTransfers,
    apy,
    series,
    balance,
    address: series.pt,
    avgProfit,
    underlyingPriceUSD,
    purchasePriceInUnderlying,
    sellPriceInUnderlying,
  };
}

function toLPShare(
  lpShare: LpSharePosition & {
    balance: BigNumber;
    apy?: number;
    targetPrice: number;
    underlyingPriceUSD?: number;
  },
  series: SeriesWithData
): LPShare {
  const { balance, underlyingPriceUSD, series: _series } = lpShare;
  const costBasis = new BigNumber(lpShare.purchasePriceInUnderlying).minus(
    new BigNumber(lpShare.sellPriceInUnderlying)
  );
  const poolTargetBalance = series.pool.targetBalance;
  const poolPTBalance = series.pool.pTBalance;
  const share = balance.div(series.pool.lpShareTotalSupply);
  const position = poolTargetBalance
    .times(share)
    .plus(poolPTBalance.times(share).times(series.pool.targetPerPT ?? new BigNumber(0)))
    .times(series.scale);
  const poolApy =
    series.pool.targetPerPT && lpShare.apy
      ? calculatePoolApy(series.pool, series.issuance, series.maturity, lpShare.apy, series.scale)
      : null;
  const poolTvl = poolPTBalance
    .times(series.pool.targetPerPT ?? new BigNumber(0))
    .plus(poolTargetBalance)
    .times(lpShare.targetPrice);

  const avgProfit = position.div(costBasis).minus(1).times(100);
  return {
    kind: "lpshare",
    share: share.times(100),
    series,
    address: _series.pool.address,
    costBasis,
    totalAmount: new BigNumber(lpShare.totalAmount),
    hasTransfers: lpShare.hasTransfers,
    avgProfit,
    position,
    balance,
    poolApy,
    poolTvl,
    underlyingPriceUSD,
  };
}

function toRLVShare(
  rlvShare: RLVPosition & {
    balance: BigNumber;
    apy?: number;
    targetPrice: number;
    underlyingPriceUSD?: number;
    totalSupply: BigNumber;
    targetDuration: BigNumber | null;
    rlvYTBalance: BigNumber;
    rlvLPSharesBalance: BigNumber;
  },
  series: SeriesWithData
): RLVShare {
  const { balance, underlyingPriceUSD, series: _series, totalSupply } = rlvShare;
  const costBasis = new BigNumber(rlvShare.purchasePriceInUnderlying).minus(
    new BigNumber(rlvShare.sellPriceInUnderlying)
  );

  const poolTargetBalance = series.pool.targetBalance;
  const poolPTBalance = series.pool.pTBalance;
  const share = balance.div(totalSupply);
  const underlyingPerPT = series.pool.targetPerPT.times(series.scale);
  const underlyingPerYT = new BigNumber(1).minus(underlyingPerPT);
  const shareOfTargetInUnderlying = share.times(poolTargetBalance).times(series.scale);
  const shareOfPTsInUnderlying = poolPTBalance.times(share).times(underlyingPerPT);
  const shareOfYTsInUnderlying = rlvShare.rlvYTBalance.times(share).times(underlyingPerYT);
  const position = shareOfPTsInUnderlying.plus(shareOfYTsInUnderlying).plus(shareOfTargetInUnderlying);

  const poolApy =
    series.pool.targetPerPT && rlvShare.apy
      ? calculatePoolApy(series.pool, series.issuance, series.maturity, rlvShare.apy, series.scale)
      : null;

  const rlvApy =
    poolApy && rlvShare.apy && series.pool.targetPerPT
      ? calculateRlvApy({
          lpShareTotalSupply: series.pool.lpShareTotalSupply,
          rlvLPBalance: rlvShare.rlvLPSharesBalance,
          rlvYTBalance: rlvShare.rlvYTBalance,
          poolApy,
          scale: series.scale,
          poolTargetBalance,
          poolPTBalance,
          targetPerPT: series.pool.targetPerPT,
          targetApy: rlvShare.apy,
        })
      : null;

  const poolTvl = poolPTBalance
    .times(series.pool.targetPerPT ?? new BigNumber(0))
    .plus(poolTargetBalance)
    .times(rlvShare.targetPrice);

  const avgProfit = position.div(costBasis).minus(1).times(100);
  return {
    kind: "rlv",
    rlv: {
      ...rlvShare.rlv,
      targetDuration: rlvShare.targetDuration,
    },
    share: share.times(100),
    series,
    address: _series.pool.address,
    costBasis,
    hasTransfers: rlvShare.hasTransfers,
    avgProfit,
    position,
    balance,
    poolApy: rlvApy,
    poolTvl,
    underlyingPriceUSD,
    totalAmount: new BigNumber(0), // TODO: add total amount to rlv position
  };
}
