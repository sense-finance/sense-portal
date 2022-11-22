import BigNumber from "bignumber.js";
import { ethers } from "ethers";
import memoize from "lodash/memoize";

import { dayjs } from "@/lib/dayjs";
import { getContract, getContractBuilder, getContractByAddressAndAbi } from "@/lib/contracts";
import { Pool, SeriesInitialized, SeriesWithPool } from "@/types/models";
import { bnToEthers, ethersToBn } from "@/lib/bignumber";
import { graphApi, backendApi, chainApi, llamaApi } from "@/lib/api";
import {
  SENSE_FIXED_PRECISION,
  TEST_ADAPTER_ADDRESSES,
  DEPRECATED_ADAPTERS,
  SPACE_INIT_SCALE_SLOT_NUMBER,
  ONE_YEAR_SECONDS,
  BUY_YT_SLIPAGGE_CUSHION,
  ONE_DAY_MS,
  ONE_YEAR_DAYS,
  POOL_FEE_PCT,
} from "@/lib/constants";
import { getNetwork, getProvider } from "@/lib/network";
import { targetToTicker } from "@/lib/utils";
import { SpaceFluxer } from "@/lib/space-fluxer";
import { getScale } from ".";
import Decimal from "decimal.js";

interface GetPoolResult extends Pool {
  series: SeriesInitialized;
  tvl: BigNumber | null;
  apy: BigNumber | null;
  targetPerPT: BigNumber | null;
  targetBalance: BigNumber;
  ptBalance: BigNumber;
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

function calculateTargetPerPT(
  ptBalance: BigNumber,
  targetBalance: BigNumber,
  totalSupply: BigNumber,
  initScale: BigNumber,
  currScale: BigNumber,
  ts: BigNumber,
  maturity: number
): BigNumber {
  const normedImpliedRate = ptBalance.plus(totalSupply).div(targetBalance.times(initScale));
  const now = dayjs().unix();
  return maturity < now
    ? currScale // technically mScale, but good enough for now.
    : new BigNumber(1)
        .div((normedImpliedRate.toNumber() + 1) ** new BigNumber(maturity - now).times(ts).toNumber())
        .div(currScale);
}

export function calculatePoolApy(
  pool: Pool,
  seriesIssuance: dayjs.Dayjs,
  seriesMaturity: dayjs.Dayjs,
  targetApy: number,
  scale: BigNumber
): BigNumber {
  if (seriesMaturity.isBefore(dayjs())) {
    return new BigNumber(targetApy);
  } else {
    const targetInUnderlying = pool.targetBalance.times(scale);
    const targetPerPT = calculateTargetPerPT(
      pool.ptBalance,
      pool.targetBalance,
      pool.lpShareTotalSupply,
      pool.initScale,
      scale,
      pool.ts,
      seriesMaturity.unix()
    );
    const ptInUnderlying = pool.ptBalance.times(targetPerPT).times(scale);
    const total = ptInUnderlying.plus(targetInUnderlying);
    const weightedPTApy = pool.impliedRate.times(ptInUnderlying.div(total));
    const weightedTargetApy = new BigNumber(targetApy).times(targetInUnderlying.div(total));

    const timeSinceInit = Math.abs(seriesIssuance.diff());
    // Extrapolate the volume we've seen since issuance out into a yearly value (note that this is a very rough estimate).
    const estVolumePerYear = pool.underlyingVolume.div(timeSinceInit / ONE_DAY_MS).times(ONE_YEAR_DAYS);
    // Space fees are taken as a percent of yield, so use the current PT implied rate as the base yield from which to take.
    // Then, determine the percent of the current pool our estimated yearly volume is (even if the pool won't be around for a year,
    // since we're calculating apy) and use that to weight the avg additional underlying we collect per underlying traded.
    const estYieldFromFees = pool.impliedRate.div(100).times(POOL_FEE_PCT).times(estVolumePerYear.div(total));

    // Take the apy as the weighted sum of the Target and PT APYs, plus the estimated yield from fees.
    return weightedPTApy.plus(weightedTargetApy).plus(estYieldFromFees);
  }
}

interface PoolWithData
  extends Omit<
    graphApi.Pool,
    | "series"
    | "underlyingVolume"
    | "targetBalance"
    | "ptBalance"
    | "ts"
    | "impliedRate"
    | "lpShareTotalSupply"
    | "initScale"
  > {
  impliedRate: BigNumber;
  targetPerPT: BigNumber;
  targetBalance: BigNumber;
  ptBalance: BigNumber;
  scale: BigNumber;
  ts: BigNumber;
  underlyingVolume: BigNumber;
  lpShareTotalSupply: BigNumber;
  initScale: BigNumber;
  series: Omit<graphApi.Pool["series"], "targetBalance" | "issuanceFee" | "cap" | "maturity" | "issuance"> & {
    targetBalance: BigNumber;
    maturity: dayjs.Dayjs;
    issuance: dayjs.Dayjs;
    issuanceFee: BigNumber;
    cap: BigNumber;
  };
}

function getPoolTVL(pool: PoolWithData, underlyingPrice: number): BigNumber | null {
  return pool.targetPerPT
    ? pool.ptBalance.times(pool.targetPerPT).plus(pool.targetBalance).times(pool.scale).times(underlyingPrice)
    : null;
}

export async function getPools(): Promise<GetPoolResult[]> {
  const now = dayjs().unix();
  const [pools, adapterBuilder, tokenBuilder] = await Promise.all([
    graphApi.getPools(getNetwork()),
    getContractBuilder("BaseAdapter"),
    getContractBuilder("Token"),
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

  const _rates = backendApi.getLatestRates(pools.map((p) => p.series.targetName));
  const _prices = llamaApi.getLatestPrices(
    pools.map((p) => p.series.target).concat(pools.map((p) => p.series.underlying))
  );

  const _pools = Promise.all(
    validPools.map(async (pool) => {
      const [_scale, _balance, cap, totalSupply] = await Promise.all([
        adapterBuilder(pool.series.adapter).callStatic.scale(),
        tokenBuilder(pool.series.target).balanceOf(pool.series.adapter),
        chainApi.getAdapterCap(pool.series),
        chainApi.getTotalSupply(pool.address),
      ]);
      const ts = new BigNumber(pool.ts);
      const targetBalance = new BigNumber(pool.targetBalance);
      const ptBalance = new BigNumber(pool.pTBalance);
      const initScale = new BigNumber(pool.initScale);
      const scale = ethersToBn(_scale, SENSE_FIXED_PRECISION);
      const targetPerPT = calculateTargetPerPT(
        ptBalance,
        targetBalance,
        totalSupply,
        initScale,
        scale,
        ts,
        pool.series.maturity
      );

      return {
        ...pool,
        targetPerPT,
        targetBalance,
        ptBalance,
        scale,
        ts,
        impliedRate: new BigNumber(pool.impliedRate),
        initScale,
        totalSupply,
        underlyingVolume: new BigNumber(pool.underlyingVolume),
        lpShareTotalSupply: new BigNumber(pool.lpShareTotalSupply),
        series: {
          ...pool.series,
          targetBalance: ethersToBn(_balance, pool.series.decimals),
          maturity: dayjs.unix(pool.series.maturity),
          issuance: dayjs.unix(pool.series.issuance),
          issuanceFee: new BigNumber(pool.series.issuanceFee),
          cap,
        },
      };
    })
  );

  const [poolsWithData, rates, prices] = await Promise.all([_pools, _rates, _prices]);
  return poolsWithData.map((p: PoolWithData) => {
    const underlyingPrice = prices[p.series.underlyingName];
    const targetData = rates[targetToTicker(p.series.targetName)];

    const apy = calculatePoolApy(p, p.series.issuance, p.series.maturity, targetData?.earn ?? 0, p.scale);
    const tvl = getPoolTVL(p, underlyingPrice ?? 0);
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
  const [scale, space, initScale] = await Promise.all([
    getScale(series),
    getContractByAddressAndAbi(series.pool.address, "Space"),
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
    supply: bnToEthers(series.pool.lpShareTotalSupply, series.pool.decimals).toString(),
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
