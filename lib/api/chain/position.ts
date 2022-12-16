import BigNumber from "bignumber.js";
import { ethers } from "ethers";

import { dayjs } from "@/lib/dayjs";
import { getContract, getContractByAddressAndAbi, getContractBuilder } from "@/lib/contracts";
import {
  SeriesWithPool,
  SeriesInitialized,
  Position,
  YT,
  PT,
  LPShare,
  SwapKind,
  Pool,
  ApyDetails,
  ARShare,
} from "@/types/models";
import { ONE_YEAR_SECONDS, BASE_PRECISION } from "@/lib/constants";
import { bnToEthers, ethersToBn } from "@/lib/bignumber";
import {
  Position as GraphPosition,
  PTPosition,
  YTPosition,
  LpSharePosition,
  AutoRollerPosition,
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
  const impliedRate = pool.ptBalance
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

export async function getAllPositions(
  address: string,
  targetName?: string,
  maturity?: dayjs.Dayjs
): Promise<Position[]> {
  const [adapterBuilder, spaceBuilder, tokenBuilder, ytBuilder, cachedPositions] = await Promise.all([
    getContractBuilder("BaseAdapter"),
    getContractBuilder("Space"),
    getContractBuilder("Token"),
    getContractBuilder("YT"),
    graphApi.getPositions(getNetwork(), address, targetName, maturity?.unix()),
  ]);

  const { lpsharePositions, ptpositions, ytpositions, autoRollerPositions } = cachedPositions;
  const positions = [...lpsharePositions, ...ptpositions, ...ytpositions, ...autoRollerPositions];

  const seriesMap = new Map<string, GraphPosition["series"]>();
  for (const position of positions) {
    if (seriesMap.has(position.series.id)) continue;
    seriesMap.set(position.series.id, position.series);
  }

  const seriesList = Array.from(seriesMap.values());
  const _latestRates = yieldApi.getLatestRates(seriesList.map((s) => s.targetName));
  const _latestPricesUSD = yieldApi.getLatestPrices(seriesList.map((s) => s.underlying));
  const _seriesData = Promise.all(
    seriesList.map(async (series) => {
      const scale = adapterBuilder(series.adapter)
        .callStatic.scale()
        .then((s) => ethersToBn(s, BASE_PRECISION));
      const targetBalance = new BigNumber(series.pool.targetBalance);
      const ptBalance = new BigNumber(series.pool.pTBalance);
      const ts = new BigNumber(series.pool.ts);
      const lpShareTotalSupply = new BigNumber(series.pool.lpShareTotalSupply);
      const initScale = new BigNumber(series.pool.initScale);
      const impliedRate = ptBalance.plus(lpShareTotalSupply).div(targetBalance.times(initScale)).minus(1);
      const space = spaceBuilder(series.pool.address);

      const targetPerPT = space.callStatic
        .getPriceFromImpliedRate(bnToEthers(impliedRate, BASE_PRECISION))
        .then((res) => ethersToBn(res, BASE_PRECISION));
      return Promise.all([scale, targetPerPT]).then(([scale, targetPerPT]) => ({
        ...series,
        maturity: dayjs.unix(series.maturity),
        issuance: dayjs.unix(series.issuance),
        issuanceFee: new BigNumber(series.issuanceFee),
        scale,
        pool: {
          ...series.pool,
          lpShareTotalSupply,
          targetBalance: new BigNumber(series.pool.targetBalance),
          ptBalance: new BigNumber(series.pool.pTBalance),
          targetPerPT,
          ts,
          initScale: new BigNumber(series.pool.initScale),
          impliedRate: new BigNumber(series.pool.impliedRate),
          underlyingVolume: new BigNumber(series.pool.underlyingVolume),
        },
      }));
    })
  ).then((res) =>
    res.reduce<{ [id: string]: typeof res[number] }>((acc, data) => ({ ...acc, [data.id]: data }), {})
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
          : undefined,
        yieldData?.rewardTokens
          ? chainApi.getProjectedRewards(yieldData.rewardTokens, balance, position.series)
          : undefined,
      ]);

      return {
        ...position,
        balance,
        accruedYield: accruedYield ? ethersToBn(accruedYield, position.series.decimals) : new BigNumber(0),
        rewardTokens: rewardTokensWithAccruedAmount ?? yieldData?.rewardTokens ?? [],
        projectedRewards: projectedRewards ?? [],
        apyDetails: yieldData?.apyDetails ?? undefined,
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

  const uniqueRlvs = [...new Set(autoRollerPositions.map((p) => p.autoRoller.id))] as const;
  const _autoRollers = Promise.all(
    uniqueRlvs
      .map((rlv) => {
        // For any two positions with the same autoRoller, the data we are fetching is the same
        const position = autoRollerPositions.find((p) => p.autoRoller.id === rlv);
        if (!position) throw new Error("No position found for autoRoller"); // Should never happen

        return position;
      })
      .map(async (position) => {
        const [balance, lpShareBalance, ytBalance, totalSupply, targetDuration] = await Promise.all([
          tokenBuilder(position.autoRoller.id).balanceOf(address),
          tokenBuilder(position.series.pool.address).balanceOf(position.autoRoller.id),
          tokenBuilder(position.series.yt).balanceOf(position.autoRoller.id),
          tokenBuilder(position.autoRoller.id).totalSupply(),
          getRLVTargetDuration(position.autoRoller.id),
        ]);

        return {
          id: position.autoRoller.id,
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
    _autoRollers,
    _latestRates,
    _latestPricesUSD,
    _seriesData,
  ]);

  const rlvMap = new Map(rlvData.map((p) => [p.id, p]));
  const rlvs = autoRollerPositions.map((position) => ({
    ...position,
    // We know this won't be undefined, so we can cast safely.
    ...(rlvMap.get(position.autoRoller.id) as typeof rlvData[number]),
  }));

  return [...yts, ...pts, ...lpShares, ...rlvs]
    .filter((p) => p.balance?.gt(0))
    .map((p) => ({
      ...p,
      apy: latestRates[p.series.targetName]?.apyBase ?? null,
      targetPrice: new BigNumber(latestPrices[p.series.underlyingName])
        .times(seriesData[p.series.id].scale)
        .toNumber(),
      underlyingPriceUSD: latestPrices[p.series.underlyingName],
    }))
    .map((p) => {
      switch (p.kind) {
        case "yt":
          return toYT(p, seriesData[p.series.id]);
        case "pt":
          return toPT(p, seriesData[p.series.id]);
        case "lpshare":
          return toLPShare(p, seriesData[p.series.id]);
        case "autoroller":
          return toARShare(p, seriesData[p.series.id]);
      }
    });
}

function toYT(
  yt: YTPosition & {
    accruedYield: BigNumber;
    balance: BigNumber;
    apy: number;
    underlyingPriceUSD?: number;
    rewardTokens: RewardToken[];
    projectedRewards: ProjectedReward[];
    apyDetails?: ApyDetails;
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
  const futurePosition = position.times(calculateYieldUntilMaturity(apy, series.maturity));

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
  pt: PTPosition & { balance: BigNumber; apy: number; underlyingPriceUSD?: number },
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
    apy: number;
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
  const poolPTBalance = series.pool.ptBalance;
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

function toARShare(
  arShare: AutoRollerPosition & {
    balance: BigNumber;
    apy: number;
    targetPrice: number;
    underlyingPriceUSD?: number;
    totalSupply: BigNumber;
    targetDuration: BigNumber | null;
    rlvYTBalance: BigNumber;
    rlvLPSharesBalance: BigNumber;
  },
  series: SeriesWithData
): ARShare {
  const { balance, underlyingPriceUSD, series: _series, totalSupply } = arShare;
  const costBasis = new BigNumber(arShare.purchasePriceInUnderlying).minus(
    new BigNumber(arShare.sellPriceInUnderlying)
  );

  const poolTargetBalance = series.pool.targetBalance;
  const poolPTBalance = series.pool.ptBalance;
  const share = balance.div(totalSupply);
  const underlyingPerPT = series.pool.targetPerPT.times(series.scale);
  const underlyingPerYT = new BigNumber(1).minus(underlyingPerPT);
  const shareOfTargetInUnderlying = share.times(poolTargetBalance).times(series.scale);
  const shareOfPTsInUnderlying = poolPTBalance.times(share).times(underlyingPerPT);
  const shareOfYTsInUnderlying = arShare.rlvYTBalance.times(share).times(underlyingPerYT);
  const position = shareOfPTsInUnderlying.plus(shareOfYTsInUnderlying).plus(shareOfTargetInUnderlying);

  const poolApy =
    series.pool.targetPerPT && arShare.apy
      ? calculatePoolApy(series.pool, series.issuance, series.maturity, arShare.apy, series.scale)
      : null;

  const rlvApy =
    poolApy && arShare.apy && series.pool.targetPerPT
      ? calculateRlvApy({
          lpShareTotalSupply: series.pool.lpShareTotalSupply,
          rlvLPBalance: arShare.rlvLPSharesBalance,
          rlvYTBalance: arShare.rlvYTBalance,
          poolApy,
          scale: series.scale,
          poolTargetBalance,
          poolPTBalance,
          targetPerPT: series.pool.targetPerPT,
          targetApy: arShare.apy,
        })
      : null;

  const poolTvl = poolPTBalance
    .times(series.pool.targetPerPT ?? new BigNumber(0))
    .plus(poolTargetBalance)
    .times(arShare.targetPrice);

  const avgProfit = position.div(costBasis).minus(1).times(100);
  return {
    kind: "autoroller",
    autoRoller: {
      id: arShare.autoRoller.id,
      address: arShare.autoRoller.id,
      cooldown: dayjs(arShare.autoRoller.cooldown),
      lastSettle: dayjs(arShare.autoRoller.lastSettle),
      targetDuration: arShare.targetDuration,
    },
    share: share.times(100),
    series,
    address: _series.pool.address,
    costBasis,
    hasTransfers: arShare.hasTransfers,
    avgProfit,
    position,
    balance,
    poolApy: rlvApy,
    poolTvl,
    underlyingPriceUSD,
    totalAmount: new BigNumber(0), // TODO: add total amount to autoroller position
  };
}
