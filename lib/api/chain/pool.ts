import BigNumber from "bignumber.js";
import { ethers } from "ethers";
import memoize from "lodash/memoize";

import { dayjs } from "@/lib/dayjs";
import { getContract, getContractBuilder, getContractByAddressAndAbi } from "@/lib/contracts";
import { Pool, SeriesInitialized, SeriesWithPool } from "@/types/models";
import { bnToEthers, ethersToBn } from "@/lib/bignumber";
import { graphApi, backendApi, chainApi } from "@/lib/api";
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
  targetPerPT: BigNumber,
  targetApy: number,
  scale: BigNumber,
  maturity: dayjs.Dayjs,
  issuance: dayjs.Dayjs,
  underlyingVolume: BigNumber,
  balance: PoolBalance
): BigNumber {
  if (maturity.diff() < 0) {
    return new BigNumber(targetApy);
  } else {
    const ptImpliedRate = getImpreciseImpliedRate(targetPerPT.times(scale), new BigNumber(1), maturity);
    const targetInUnderlying = balance.target.times(scale);
    const ptInUnderlying = balance.pt.times(targetPerPT).times(scale);
    const total = ptInUnderlying.plus(targetInUnderlying);
    const weightedPTApy = ptImpliedRate.times(ptInUnderlying.div(total));
    const weightedTargetApy = new BigNumber(targetApy).times(targetInUnderlying.div(total));

    const timeSinceInit = Math.abs(issuance.diff());
    // Extrapolate the volume we've seen since issuance out into a yearly value (note that this is a very rough estimate).
    const estVolumePerYear = underlyingVolume.div(timeSinceInit / ONE_DAY_MS).times(ONE_YEAR_DAYS);
    // Space fees are taken as a percent of yield, so use the current PT implied rate as the base yield from which to take.
    // Then, determine the percent of the current pool our estimated yearly volume is (even if the pool won't be around for a year,
    // since we're calculating apy) and use that to weight the avg additional underlying we collect per underlying traded.
    const estYieldFromFees = ptImpliedRate.div(100).times(POOL_FEE_PCT).times(estVolumePerYear.div(total));

    // Take the apy as the weighted sum of the Target and PT APYs, plus the estimated yield from fees.
    return weightedPTApy.plus(weightedTargetApy).plus(estYieldFromFees);
  }
}

interface PoolWithData extends Omit<graphApi.Pool, "series" | "underlyingVolume"> {
  targetPerPT: BigNumber | null;
  targetBalance: BigNumber;
  ptBalance: BigNumber;
  scale: BigNumber;
  ts: BigNumber;
  underlyingVolume: BigNumber;
  series: Omit<graphApi.Pool["series"], "targetBalance" | "issuanceFee" | "cap" | "maturity" | "issuance"> & {
    targetBalance: BigNumber;
    maturity: dayjs.Dayjs;
    issuance: dayjs.Dayjs;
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
        pool.targetPerPT,
        underlying?.earn ?? 0,
        pool.scale,
        pool.series.maturity,
        pool.series.issuance,
        pool.underlyingVolume,
        {
          pt: pool.ptBalance,
          target: pool.targetBalance,
        }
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
  const [pools, vault, spaceBuilder, adapterBuilder, tokenBuilder] = await Promise.all([
    graphApi.getPools(getNetwork()),
    getContract("Vault"),
    getContractBuilder("Space"),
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

  const _prices = backendApi.getLatestRates(pools.map((p) => p.series.targetName));
  const _pools = Promise.all(
    validPools.map(async (pool) => {
      const space = spaceBuilder(pool.address);
      const [_scale, _balance, cap, totalSupply] = await Promise.all([
        adapterBuilder(pool.series.adapter).callStatic.scale(),
        tokenBuilder(pool.series.target).balanceOf(pool.series.adapter),
        chainApi.getAdapterCap(pool.series),
        chainApi.getTotalSupply(pool.address),
      ]);
      const ts = new BigNumber(pool.ts);
      const targetBalance = new BigNumber(pool.targetBalance);
      const ptBalance = new BigNumber(pool.pTBalance);
      // const impliedRate = new BigNumber(pool.impliedRate)
      const initScale = new BigNumber(pool.initScale);
      const scale = ethersToBn(_scale, SENSE_FIXED_PRECISION);

      const normedImpliedRate = ptBalance.plus(totalSupply).div(targetBalance.times(initScale));

      const now = dayjs().unix();
      const price =
        pool.series.maturity < now
          ? new BigNumber(1)
          : new BigNumber(1)
              .div(
                normedImpliedRate
                  // .pow(pool.series.maturity - now) - long run times
                  .div(new BigNumber(1).div(ts))
              )
              .div(scale);

      const targetPerPT = await chainApi._getTargetPerPT(space, pool.series, {
        poolId: pool.poolId,
        targetBalance: bnToEthers(targetBalance, pool.series.decimals),
        ptBalance: bnToEthers(ptBalance, pool.series.decimals),
      });

      return {
        ...pool,
        targetPerPT: isRight(targetPerPT) ? unwrap(targetPerPT) : null,
        targetBalance,
        ptBalance,
        scale,
        ts,
        underlyingVolume: new BigNumber(pool.underlyingVolume),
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
