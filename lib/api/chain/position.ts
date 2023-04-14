import BigNumber from "bignumber.js";
import { ethers } from "ethers";

import { dayjs } from "@/lib/dayjs";
import { getContract, getContractByAddressAndAbi, getContractBuilder } from "@/lib/contracts";
import {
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
import { PTPosition, YTPosition, LpSharePosition, RLVPosition } from "@/lib/api/graph";
import { graphApi, yieldApi, chainApi } from "@/lib/api";
import { getNetwork } from "@/lib/network";
import { calculatePoolApy } from "./pool";
import { calculateRlvApy } from "./rlv";
import globalLog from "@/lib/logger";
import type { ProjectedReward, RewardToken } from "@/types/models";

const log = globalLog.getLogger("api/chain/position.ts");

export function getNumPositions(portfolio: Portfolio): number {
  return portfolio.lpshare.length + portfolio.pt.length + portfolio.yt.length + portfolio.rlv.length;
}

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
    .catch((e) => {
      log.error("getTargetPerPT failed with error:", e);
      return ethers.BigNumber.from(0);
    })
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

interface PoolData {
  targetPerPT: BigNumber;
  impliedRate: BigNumber;
}

interface AdapterData {
  id: string;
  balance: BigNumber;
  scale: BigNumber;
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
  log.debug("getPortfolio: Fetched portfolio data from subgraph");

  const { lpsharePositions, ptpositions, ytpositions, rlvPositions, activeSeries, settledSeries } = portfolio;
  const _series = [...lpsharePositions, ...ptpositions, ...ytpositions, ...rlvPositions].map((p) => p.series);
  const _allSeries = [..._series, ...activeSeries, ...settledSeries];
  const seriesMap: { [pt: string]: SeriesInitialized } = _allSeries.reduce((acc, s) => {
    return { ...acc, [s.pt]: s };
  }, {});
  const seriesList = Object.values(seriesMap);

  const _poolData = Promise.all(
    _series.map(async (series) => {
      const pool = series.pool;
      const impliedRate = pool.pTBalance
        .plus(pool.lpShareTotalSupply)
        .div(pool.targetBalance.times(pool.initScale))
        .minus(1);
      const space = spaceBuilder(series.pool.address);
      const targetPerPT = await space.callStatic
        .getPriceFromImpliedRate(bnToEthers(impliedRate, BASE_PRECISION))
        .catch((e) => {
          log.error("space.callStatic.getPriceFromImpliedRate() failed for series:", series, "with error", e);
          return ethers.BigNumber.from(0);
        })
        .then((price) => ethersToBn(price, BASE_PRECISION));

      return {
        targetPerPT,
        impliedRate,
        address: series.pool.address,
      };
    })
  ).then((res) => {
    log.debug("getPortfolio: Fetched pool data");
    return res.reduce<{ [address: string]: typeof res[number] }>(
      (acc, data) => ({ ...acc, [data.address]: data }),
      {}
    );
  });

  const _adapterData = Promise.all(
    seriesList.map(async (series) => {
      const scale = await adapterBuilder(series.adapter)
        .callStatic.scale()
        .catch((e) => {
          log.error("adapter.callStatic.scale() failed for series:", series, "with error", e);
          return ethers.BigNumber.from(0);
        })
        .then((s) => ethersToBn(s, BASE_PRECISION));
      const balance = await tokenBuilder(series.target)
        .balanceOf(series.adapter)
        .then((balance) => ethersToBn(balance, series.decimals));
      return {
        id: series.adapter,
        balance,
        scale,
      };
    })
  ).then((res) => {
    log.debug("getPortfolio: Fetched adapter data");
    return res.reduce<{ [id: string]: typeof res[number] }>((acc, data) => ({ ...acc, [data.id]: data }), {});
  });

  const _latestRates = yieldApi.getLatestRates(seriesList.map((s) => s.targetName));
  const _latestPricesUSD = yieldApi.getLatestPrices(seriesList.map((s) => s.underlying));
  const _lpShares = Promise.all(
    lpsharePositions.map(async (position) => {
      const balance = await tokenBuilder(position.series.pool.address).balanceOf(address);
      return {
        ...position,
        balance: ethersToBn(balance, position.series.pool.decimals),
      };
    })
  ).then((res) => {
    log.debug("getPortfolio: Fetched lp shares data");
    return res;
  });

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

      log.debug("getPortfolio: Fetched yt's data");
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

  const uniqueRlvs = [...new Set(rlvPositions.map((p) => p.rlv.id))];
  const _rlvs = Promise.all(
    uniqueRlvs
      .map((rlv) => {
        // For any two positions with the same rlv, the data we are fetching is the same
        const position = rlvPositions.find((p) => p.rlv.id === rlv);
        if (!position) throw new Error("getPortfolio: No position found for rlv"); // Should never happen

        return position;
      })
      .map(async (position) => {
        const [balance, lpShareBalance, ytBalance, totalSupply] = await Promise.all([
          tokenBuilder(position.rlv.id).balanceOf(address),
          tokenBuilder(position.series.pool.address).balanceOf(position.rlv.id),
          tokenBuilder(position.series.yt).balanceOf(position.rlv.id),
          tokenBuilder(position.rlv.id).totalSupply(),
        ]);

        log.debug("getPortfolio: Fetched rlv's data");
        return {
          id: position.rlv.id,
          balance: ethersToBn(balance, position.series.decimals),
          totalSupply: ethersToBn(totalSupply, position.series.decimals),
          rlvYTBalance: ethersToBn(ytBalance, position.series.decimals),
          rlvLPSharesBalance: ethersToBn(lpShareBalance, position.series.pool.decimals),
        };
      })
  );

  const [lpShares, yts, pts, rlvData, latestRates, latestPrices, poolData, adapterData] = await Promise.all([
    _lpShares,
    _yts,
    _pts,
    _rlvs,
    _latestRates,
    _latestPricesUSD,
    _poolData,
    _adapterData,
  ]);
  log.debug("getPortfolio: Fetched all data");

  const rlvMap = new Map(rlvData.map((p) => [p.id, p]));
  const rlvs = rlvPositions.map((position) => ({
    ...position,
    // We know this won't be undefined, so we can cast safely.
    ...(rlvMap.get(position.rlv.id) as typeof rlvData[number]),
  }));

  function augmentPosition<
    P extends { series: { targetName: string; underlyingName: string; adapter: string } }
  >(p: P): P & { apy: number | null; targetPrice: number; underlyingPriceUSD: number } {
    return {
      ...p,
      apy: latestRates[p.series.targetName]?.apyBase || null,
      targetPrice: new BigNumber(latestPrices[p.series.underlyingName])
        .times(adapterData[p.series.adapter].scale)
        .toNumber(),
      underlyingPriceUSD: latestPrices[p.series.underlyingName],
    };
  }

  return {
    yt: yts
      .filter((p) => p.balance?.gt(0))
      .map((p) => toYT(augmentPosition(p), poolData[p.series.pool.address], adapterData[p.series.adapter])),
    pt: pts
      .filter((p) => p.balance?.gt(0))
      .map((p) => toPT(augmentPosition(p), poolData[p.series.pool.address], adapterData[p.series.adapter])),
    lpshare: lpShares
      .filter((p) => p.balance?.gt(0))
      .map((p) =>
        toLPShare(augmentPosition(p), poolData[p.series.pool.address], adapterData[p.series.adapter])
      ),
    rlv: rlvs
      .filter((p) => p.balance?.gt(0))
      .map((p) =>
        toRLVShare(augmentPosition(p), poolData[p.series.pool.address], adapterData[p.series.adapter])
      ),
    activeSeries: portfolio.activeSeries.map((s) => ({
      ...s,
      targetPrice: new BigNumber(latestPrices[s.underlyingName]).times(adapterData[s.adapter].scale),
      adapterBalance: adapterData[s.adapter].balance,
    })),
    settledSeries: portfolio.settledSeries.map((s) => ({
      ...s,
      targetPrice: new BigNumber(latestPrices[s.underlyingName]).times(adapterData[s.adapter].scale),
      adapterBalance: adapterData[s.adapter].balance,
    })),
  };
}

function toYT(
  yt: YTPosition & {
    accruedYield: BigNumber;
    balance: BigNumber;
    apy: number | null;
    underlyingPriceUSD?: number;
    rewardTokens: RewardToken[] | null;
    projectedRewards: ProjectedReward[] | null;
    apyDetails: ApyDetails | null;
  },
  pool: PoolData,
  adapter: AdapterData
): YT {
  const { balance, underlyingPriceUSD, collected, apy, apyDetails, rewardTokens, projectedRewards } = yt;
  const accruedYield = yt.accruedYield;
  const purchasePriceInUnderlying = new BigNumber(yt.purchasePriceInUnderlying);
  const sellPriceInUnderlying = new BigNumber(yt.sellPriceInUnderlying);

  const underlyingPerPT = pool.targetPerPT.times(adapter.scale);
  const underlyingPerYT = underlyingPerPT && new BigNumber(1).minus(underlyingPerPT);
  const targetPerYT = underlyingPerYT.div(adapter.scale);
  const totalPricePurchasedInUnderlying = new BigNumber(yt.purchasePriceInUnderlying).minus(
    new BigNumber(yt.sellPriceInUnderlying)
  );
  const costBasis = totalPricePurchasedInUnderlying.minus(new BigNumber(collected));
  const isMatured = yt.series.maturity.isBefore(dayjs());
  const positionInTarget = isMatured ? accruedYield : targetPerYT.times(balance).plus(accruedYield);
  const positionInUnderlying = positionInTarget.times(adapter.scale);
  const positionWithRewards =
    underlyingPriceUSD && rewardTokens
      ? rewardTokens.reduce((acc, { accrued, priceUsd }) => {
          const rewardInUnderlying =
            accrued && priceUsd ? accrued.times(priceUsd).div(underlyingPriceUSD) : new BigNumber(0);
          return acc.plus(rewardInUnderlying);
        }, positionInUnderlying)
      : null;

  const position = positionWithRewards ?? positionInUnderlying;
  const futurePosition = apy ? position.times(calculateYieldUntilMaturity(apy, yt.series.maturity)) : null;

  const avgProfit = position
    .div(balance)
    .div(purchasePriceInUnderlying.div(yt.totalAmount))
    .minus(1)
    .times(100);
  const futureAvgProfit = futurePosition
    ? futurePosition.div(balance).div(purchasePriceInUnderlying.div(yt.totalAmount)).minus(1).times(100)
    : null;

  return {
    kind: "yt",
    position,
    futurePosition,
    totalAmount: new BigNumber(yt.totalAmount),
    costBasis,
    avgProfit,
    futureAvgProfit,
    hasTransfers: yt.hasTransfers,
    series: yt.series,
    impliedApy: pool.impliedRate,
    accruedYieldInTarget: accruedYield,
    accruedYieldInUnderlying: accruedYield.times(adapter.scale),
    balance,
    address: yt.series.yt,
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
  pt: PTPosition & { balance: BigNumber; apy: number | null; underlyingPriceUSD?: number },
  pool: PoolData,
  adapter: AdapterData
): PT {
  const { balance, apy, underlyingPriceUSD } = pt;
  const amountRedeemedUnderlying = new BigNumber(pt.redeemed);
  const purchasePriceInUnderlying = new BigNumber(pt.purchasePriceInUnderlying);
  const sellPriceInUnderlying = new BigNumber(pt.sellPriceInUnderlying);
  const totalPricePurchasedInUnderlying = purchasePriceInUnderlying
    .minus(sellPriceInUnderlying)
    .minus(amountRedeemedUnderlying);
  const totalSellPriceInUnderlying =
    pool.targetPerPT?.times(balance).times(adapter.scale) ?? new BigNumber(0);
  const avgProfit = totalSellPriceInUnderlying
    .div(balance)
    .div(purchasePriceInUnderlying.div(pt.totalAmount))
    .minus(1)
    .times(100);

  return {
    kind: "pt",
    position: totalSellPriceInUnderlying,
    futurePosition: balance,
    impliedApy: pool.impliedRate,
    costBasis: totalPricePurchasedInUnderlying,
    totalAmount: new BigNumber(pt.totalAmount),
    hasTransfers: pt.hasTransfers,
    apy,
    series: pt.series,
    balance,
    address: pt.series.pt,
    avgProfit,
    underlyingPriceUSD,
    purchasePriceInUnderlying,
    sellPriceInUnderlying,
  };
}

function toLPShare(
  lpShare: LpSharePosition & {
    balance: BigNumber;
    apy: number | null;
    targetPrice: number;
    underlyingPriceUSD?: number;
  },
  pool: PoolData,
  adapter: AdapterData
): LPShare {
  const { balance, underlyingPriceUSD, series } = lpShare;
  const costBasis = new BigNumber(lpShare.purchasePriceInUnderlying).minus(
    new BigNumber(lpShare.sellPriceInUnderlying)
  );
  const poolTargetBalance = series.pool.targetBalance;
  const poolPTBalance = series.pool.pTBalance;
  const share = balance.div(series.pool.lpShareTotalSupply);
  const position = poolTargetBalance
    .times(share)
    .plus(poolPTBalance.times(share).times(pool.targetPerPT ?? new BigNumber(0)))
    .times(adapter.scale);
  const poolApy =
    pool.targetPerPT && lpShare.apy
      ? calculatePoolApy(series.pool, series.issuance, series.maturity, lpShare.apy, adapter.scale)
      : null;
  const poolTvl = poolPTBalance
    .times(pool.targetPerPT ?? new BigNumber(0))
    .plus(poolTargetBalance)
    .times(lpShare.targetPrice);

  const avgProfit = position.div(costBasis).minus(1).times(100);
  return {
    kind: "lpshare",
    apy: lpShare.apy,
    share: share.times(100),
    series: lpShare.series,
    address: series.pool.address,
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
    apy: number | null;
    targetPrice: number;
    underlyingPriceUSD?: number;
    totalSupply: BigNumber;
    rlvYTBalance: BigNumber;
    rlvLPSharesBalance: BigNumber;
  },
  pool: PoolData,
  adapter: AdapterData
): RLVShare {
  const { balance, underlyingPriceUSD, series, totalSupply } = rlvShare;
  const costBasis = new BigNumber(rlvShare.purchasePriceInUnderlying).minus(
    new BigNumber(rlvShare.sellPriceInUnderlying)
  );

  const poolTargetBalance = series.pool.targetBalance;
  const poolPTBalance = series.pool.pTBalance;
  const share = balance.div(totalSupply);
  const underlyingPerPT = pool.targetPerPT.times(adapter.scale);
  const underlyingPerYT = new BigNumber(1).minus(underlyingPerPT);
  const shareOfTargetInUnderlying = share.times(poolTargetBalance).times(adapter.scale);
  const shareOfPTsInUnderlying = poolPTBalance.times(share).times(underlyingPerPT);
  const shareOfYTsInUnderlying = rlvShare.rlvYTBalance.times(share).times(underlyingPerYT);
  const position = shareOfPTsInUnderlying.plus(shareOfYTsInUnderlying).plus(shareOfTargetInUnderlying);

  const poolApy =
    pool.targetPerPT && rlvShare.apy
      ? calculatePoolApy(series.pool, series.issuance, series.maturity, rlvShare.apy, adapter.scale)
      : null;

  const rlvApy =
    poolApy && rlvShare.apy && pool.targetPerPT
      ? calculateRlvApy({
          lpShareTotalSupply: series.pool.lpShareTotalSupply,
          rlvLPBalance: rlvShare.rlvLPSharesBalance,
          rlvYTBalance: rlvShare.rlvYTBalance,
          poolApy,
          scale: adapter.scale,
          poolTargetBalance,
          poolPTBalance,
          targetPerPT: pool.targetPerPT,
          targetApy: rlvShare.apy,
        })
      : null;

  const poolTvl = poolPTBalance
    .times(pool.targetPerPT ?? new BigNumber(0))
    .plus(poolTargetBalance)
    .times(rlvShare.targetPrice);

  const avgProfit = position.div(costBasis).minus(1).times(100);
  return {
    kind: "rlv",
    apy: rlvShare.apy,
    rlv: rlvShare.rlv,
    share: share.times(100),
    series,
    address: series.pool.address,
    costBasis,
    hasTransfers: rlvShare.hasTransfers,
    avgProfit,
    position,
    balance,
    poolApy: rlvApy,
    poolTvl,
    underlyingPriceUSD,
    totalAmount: new BigNumber(0), // TODO: add total amount to rlv position
    invalidScale: adapter.scale.isZero(),
  };
}
