import BigNumber from "bignumber.js";
import { ethers } from "ethers";
import memoize from "lodash/memoize";

import { dayjs } from "@/lib/dayjs";
import { getContract, getContractBuilder, getContractByAddressAndAbi } from "@/lib/contracts";
import { Pool, SeriesInitialized, SeriesWithPool } from "@/types/models";
import { ethersToBn } from "@/lib/bignumber";
import { graphApi, backendApi, chainApi } from "@/lib/api";
import { getBlockFinder } from "@/lib/chain/utils";
import {
  SENSE_FIXED_PRECISION,
  TEST_ADAPTER_ADDRESSES,
  DEPRECATED_ADAPTERS,
  SPACE_INIT_SCALE_SLOT_NUMBER,
  ONE_YEAR_SECONDS,
  BUY_YT_SLIPAGGE_CUSHION,
} from "@/lib/constants";
import { getImpreciseImpliedRate } from "./position";
import { getNetwork, getProvider } from "@/lib/network";
import { targetToTicker } from "@/lib/utils";
import { SpaceFluxer } from "@/lib/space-fluxer";
import { getScale, getTotalSupply } from ".";
import Decimal from "decimal.js";
import { isRight, unwrap } from "@/lib/either";

interface GetPoolResult extends Pool {
  series: SeriesInitialized;
  tvl: BigNumber | null;
  apy: BigNumber | null;
  targetPerPT: BigNumber | null;
  targetBalance: BigNumber;
  ptBalance: BigNumber;
}

interface PoolBalance {
  target: BigNumber;
  pt: BigNumber;
}

export async function calculateImpliedRate(
  pool: Pool,
  ptBalance: BigNumber,
  targetBalance: BigNumber,
  lpTotalSupply: BigNumber
): Promise<BigNumber> {
  const initScale = await chainApi.getPoolInitScale(pool);
  const ts = await chainApi.getPoolTimestretch(pool);
  return _calculateImpliedRate(ptBalance, targetBalance, lpTotalSupply, ts, initScale);
}

export function _calculateImpliedRate(
  ptBalance: BigNumber,
  targetBalance: BigNumber,
  lpTotalSupply: BigNumber,
  ts: BigNumber,
  initScale: BigNumber
): BigNumber {
  const tsPeriodPerYear = new BigNumber(ONE_YEAR_SECONDS).div(ts);
  return new BigNumber(
    ptBalance.plus(lpTotalSupply).div(targetBalance.times(initScale)).toNumber() **
      // Convert rate per timestretch period to an annual rate
      tsPeriodPerYear.toNumber() -
      1
  ).times(100);
}

export function calculatePoolApy(
  ts: BigNumber,
  targetPerPT: BigNumber,
  targetApy: number,
  scale: BigNumber,
  maturity: dayjs.Dayjs,
  balance: PoolBalance,
  _pastBalance?: PoolBalance
): BigNumber {
  if (maturity.diff() < 0) {
    return new BigNumber(targetApy);
  } else {
    // FIXME: We should figure out how to include fees in the calculation.
    // const pastBalance = _pastBalance ? _pastBalance : balance;
    // const ttm = Math.abs(maturity.diff(undefined, "second"));
    // const a = new BigNumber(1).minus(ts.times(ttm));
    // "Current" invariant using past reserves (the invariant as if time were the only factor)
    // const timeOnlyInvariant = new BigNumber(pastBalance.pt.toNumber() ** a.toNumber()).plus(
    //   pastBalance.target.toNumber() ** a.toNumber()
    // );
    // True current invariant (factors in changes due to time and fees)
    // const invariant = new BigNumber(balance.pt.toNumber() ** a.toNumber()).plus(
    //   balance.target.toNumber() ** a.toNumber()
    // );
    // Invariant growth due only to fees
    // const growthFromFees = invariant.div(timeOnlyInvariant).pow(ONE_YEAR_DAYS);

    const ptImpliedRate = getImpreciseImpliedRate(targetPerPT.times(scale), new BigNumber(1), maturity);
    const targetInUnderlying = balance.target.times(scale);
    const ptInUnderlying = balance.pt.times(targetPerPT).times(scale);
    const total = ptInUnderlying.plus(targetInUnderlying);
    const weightedPTApy = ptImpliedRate.times(ptInUnderlying.div(total));
    const weightedTargetApy = new BigNumber(targetApy).times(targetInUnderlying.div(total));
    // Take the apy as the weighted sum of the Target and PT APYs, amplified by the grwoth
    // from fees (which in effect densify the LP shares, and make each redeemable for more PTs/Target).
    return weightedPTApy.plus(weightedTargetApy);
  }
}

interface PoolWithData extends Omit<graphApi.Pool, "series"> {
  targetPerPT: BigNumber | null;
  targetBalance: BigNumber;
  ptBalance: BigNumber;
  pastTargetBalance?: BigNumber;
  pastPTBalance?: BigNumber;
  scale: BigNumber;
  ts: BigNumber;
  series: Omit<graphApi.Pool["series"], "targetBalance" | "issuanceFee" | "cap" | "maturity"> & {
    targetBalance: BigNumber;
    maturity: dayjs.Dayjs;
    issuanceFee: BigNumber;
    cap: BigNumber;
  };
}

export function getPoolAPY(
  pool: PoolWithData,
  underlying: { price: number; earn: number }
): BigNumber | null {
  return pool.targetPerPT
    ? calculatePoolApy(
        pool.ts,
        pool.targetPerPT,
        underlying?.earn ?? 0,
        pool.scale,
        pool.series.maturity,
        { pt: pool.ptBalance, target: pool.targetBalance },
        pool.pastTargetBalance && pool.pastPTBalance
          ? { pt: pool.pastPTBalance, target: pool.pastTargetBalance }
          : undefined
      )
    : null;
}

export function getPoolTVL(pool: PoolWithData, price: number): BigNumber | null {
  return pool.targetPerPT
    ? pool.ptBalance.times(pool.targetPerPT).plus(pool.targetBalance).times(pool.scale).times(price)
    : null;
}

export function getTokenBalances(
  tokenBalances: ethers.BigNumber[],
  ptIndex: 0 | 1
): { targetBalance: ethers.BigNumber; ptBalance: ethers.BigNumber } {
  return {
    targetBalance: tokenBalances[1 - ptIndex],
    ptBalance: tokenBalances[ptIndex],
  };
}

export async function getPools(): Promise<GetPoolResult[]> {
  const now = dayjs().unix();
  const aDayAgo = dayjs().subtract(1, "day").unix();
  const [pools, vault, spaceBuilder, adapterBuilder, tokenBuilder, dayAgoBlock] = await Promise.all([
    graphApi.getPools(getNetwork()),
    getContract("Vault"),
    getContractBuilder("Space"),
    getContractBuilder("BaseAdapter"),
    getContractBuilder("Token"),
    getBlockFinder().getNearestBlockAfterTimestamp(aDayAgo),
  ]);

  // TODO(andrea): filter by active series on the backend
  const _relevantPools = pools.filter((p) => p.series.maturity > now);
  // Filter out pools from test adapters
  const relevantPools = _relevantPools.filter(
    (p) => !TEST_ADAPTER_ADDRESSES.includes(ethers.utils.getAddress(p.series.adapter))
  );
  // Filter out deprecated adapters
  const validPools = relevantPools.filter(
    (p) => !DEPRECATED_ADAPTERS.includes(p.series.adapter.toLowerCase())
  );

  const _prices = backendApi.getLatestRates(pools.map((p) => p.series.targetName));
  const _pools = Promise.all(
    validPools.map(async (pool) => {
      const space = spaceBuilder(pool.address);
      const _latestProm = Promise.all([
        vault.getPoolTokens(pool.poolId),
        space.pti(),
        adapterBuilder(pool.series.adapter).callStatic.scale(),
        tokenBuilder(pool.series.target).balanceOf(pool.series.adapter),
        space.ts(),
      ]);
      const _pastProm: Promise<{ balances: any[] } | undefined> = vault
        .getPoolTokens(pool.poolId, { blockTag: dayAgoBlock.number })
        .catch(() => undefined);
      // This can fail if the space is newly deployed. We cheat a bit and pass it the current
      // balances, so the calculations below stay the same.
      // Ideally we'd start from `max(spaceDeployBlock, dayAgoBlock.number), but
      // finding the deploy block is expensive. We can consider caching it in the future.
      const [tokenBalances, ptIndex, _scale, _balance, ts] = await _latestProm;
      const _pastTokenBalances = await _pastProm;

      const scale = ethersToBn(_scale, SENSE_FIXED_PRECISION);
      const { targetBalance: tBal, ptBalance: ptBal } = getTokenBalances(tokenBalances.balances, ptIndex);
      const targetBalance = ethersToBn(tBal, pool.series.decimals);
      const ptBalance = ethersToBn(ptBal, pool.series.decimals);

      const pastTargetBalance =
        _pastTokenBalances && ethersToBn(_pastTokenBalances.balances[1 - ptIndex], pool.series.decimals);
      const pastPTBalance =
        _pastTokenBalances && ethersToBn(_pastTokenBalances.balances[ptIndex], pool.series.decimals);

      const [targetPerPT, cap] = await Promise.all([
        chainApi._getTargetPerPT(space, pool.series, {
          poolId: pool.poolId,
          targetBalance: tokenBalances.balances[1 - ptIndex],
          ptBalance: tokenBalances.balances[ptIndex],
        }),
        chainApi.getAdapterCap(pool.series),
      ]);

      return {
        ...pool,
        targetPerPT: isRight(targetPerPT) ? unwrap(targetPerPT) : null,
        targetBalance,
        ptBalance,
        pastTargetBalance,
        pastPTBalance,
        scale,
        ts: ethersToBn(ts, SENSE_FIXED_PRECISION),
        series: {
          ...pool.series,
          targetBalance: ethersToBn(_balance, pool.series.decimals),
          maturity: dayjs.unix(pool.series.maturity),
          issuanceFee: new BigNumber(pool.series.issuanceFee),
          cap,
        },
      };
    })
  );

  const [poolsWithData, prices] = await Promise.all([_pools, _prices]);
  return poolsWithData.map((p: PoolWithData) => {
    const underlyingData = prices[targetToTicker(p.series.targetName)];

    const apy = getPoolAPY(p, underlyingData);
    const tvl = getPoolTVL(p, underlyingData?.price ?? 0);
    return {
      ...p,
      apy,
      tvl,
    };
  });
}

export interface PoolLiquidity {
  targetBalance: BigNumber;
  ptBalance: BigNumber;
}

export async function getPoolLiquidity(series: SeriesInitialized, pool: Pool): Promise<PoolLiquidity> {
  const vault = await getContract("Vault");
  const [tokens, balances] = await vault.getPoolTokens(pool.poolId);
  const tIdx = tokens.findIndex((t: string) => t.toLowerCase() === series.target.toLowerCase());

  const targetBalance = ethersToBn(balances[tIdx], series.decimals);
  const ptBalance = ethersToBn(balances[1 - tIdx], series.decimals);

  return { targetBalance, ptBalance };
}

export async function getPoolInitScale(pool: Pool): Promise<BigNumber> {
  const provider = getProvider(getNetwork());
  return new BigNumber(await provider.getStorageAt(pool.address, SPACE_INIT_SCALE_SLOT_NUMBER)).div(
    new BigNumber(10).pow(SENSE_FIXED_PRECISION)
  );
}

export async function getPoolTimestretch(pool: Pool): Promise<BigNumber> {
  const space = await getContractByAddressAndAbi(pool.address, "Space");
  return new BigNumber(1).div(ethersToBn(await space.ts(), SENSE_FIXED_PRECISION));
}

async function _getBuyYTTargetToBorrow(
  targetInForYTs: string,
  series: SeriesWithPool
): Promise<BigNumber | null> {
  const provider = getProvider(getNetwork());

  const ifee = series.issuanceFee;
  const [scale, space, supply, initScale] = await Promise.all([
    getScale(series),
    getContractByAddressAndAbi(series.pool.address, "Space"),
    getTotalSupply(series.pool.address),
    getPoolInitScale(series.pool),
  ]);

  const [_ts, _g2, reserves, { timestamp: latestTS }] = await Promise.all([
    space.ts(),
    space.g2(),
    getPoolLiquidity(series, series.pool),
    provider.getBlock("latest"),
  ]);

  const maturity = series.maturity.unix();
  const ttm = maturity - latestTS;
  const ts = ethersToBn(_ts, SENSE_FIXED_PRECISION);
  const g2 = ethersToBn(_g2, SENSE_FIXED_PRECISION);

  const fluxerArgs = {
    ttm: ttm.toString(),
    ts: ts.toString(),
    g2: g2.toString(),
    scale: scale.toString(),
    initScale: initScale.toString(),
    ifee: ifee.toString(),
    ptReserves: reserves.ptBalance.toString(),
    targetReserves: reserves.targetBalance.toString(),
    supply: supply.toString(),
  };

  const spaceFluxer = new SpaceFluxer(fluxerArgs);

  const optimalTargetReturned = new BigNumber(targetInForYTs).times(
    new BigNumber(BUY_YT_SLIPAGGE_CUSHION).div(100)
  );

  const buyYTTargetToBorrow = spaceFluxer.getTargetToBorrow(
    new Decimal(targetInForYTs),
    new Decimal(optimalTargetReturned.toString())
  );

  return Number.isNaN(buyYTTargetToBorrow) || !buyYTTargetToBorrow
    ? null
    : new BigNumber(buyYTTargetToBorrow);
}

export const getBuyYTTargetToBorrow = memoize(_getBuyYTTargetToBorrow);
