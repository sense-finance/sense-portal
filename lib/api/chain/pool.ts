import BigNumber from "bignumber.js";
import { ethers } from "ethers";
import memoize from "lodash/memoize";

import { dayjs } from "@/lib/dayjs";
import { getContract, getContractBuilder, getContractByAddressAndAbi } from "@/lib/contracts";
import { graphApi, chainApi, yieldApi } from "@/lib/api";
import { AutoRoller, Pool, SeriesInitialized, SeriesWithPool } from "@/types/models";
import { bnToEthers, ethersToBn } from "@/lib/bignumber";
import {
  BASE_PRECISION,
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
import { SpaceFluxer } from "@/lib/space-fluxer";
import { calculateRlvApy, getScale, isOnCooldown } from ".";
import Decimal from "decimal.js";

interface GetPoolResult extends Pool {
  series: SeriesInitialized;
  tvl: BigNumber | null;
  apy: BigNumber | null;
  targetPerPT: BigNumber | null;
  targetBalance: BigNumber;
  pTBalance: BigNumber;
  autoRoller?: AutoRoller;
}

export async function calculateImpliedRate(
  pool: Pool,
  pTBalance: BigNumber,
  targetBalance: BigNumber,
  lpTotalSupply: BigNumber
): Promise<BigNumber> {
  const initScale = await chainApi.getPoolInitScale(pool);
  const ts = await chainApi.getPoolTimestretch(pool);
  return _calculateImpliedRate(pTBalance, targetBalance, lpTotalSupply, ts, initScale);
}

export function _calculateImpliedRate(
  pTBalance: BigNumber,
  targetBalance: BigNumber,
  lpTotalSupply: BigNumber,
  ts: BigNumber,
  initScale: BigNumber
): BigNumber {
  const tsPeriodPerYear = new BigNumber(ONE_YEAR_SECONDS).div(ts);
  return new BigNumber(
    pTBalance.plus(lpTotalSupply).div(targetBalance.times(initScale)).toNumber() **
      // Convert rate per timestretch period to an annual rate
      tsPeriodPerYear.toNumber() -
      1
  ).times(100);
}

function calculateTargetPerPT(
  pTBalance: BigNumber,
  targetBalance: BigNumber,
  totalSupply: BigNumber,
  initScale: BigNumber,
  currScale: BigNumber,
  ts: BigNumber,
  maturity: number
): BigNumber {
  const normedImpliedRate = pTBalance.plus(totalSupply).div(targetBalance.times(initScale));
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
      pool.pTBalance,
      pool.targetBalance,
      pool.lpShareTotalSupply,
      pool.initScale,
      scale,
      pool.ts,
      seriesMaturity.unix()
    );
    const ptInUnderlying = pool.pTBalance.times(targetPerPT).times(scale);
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

type UnusedPoolProps =
  | "series"
  | "underlyingVolume"
  | "targetBalance"
  | "pTBalance"
  | "ts"
  | "impliedRate"
  | "lpShareTotalSupply"
  | "initScale"
  | "autoRoller";

interface PoolWithData extends Omit<graphApi.Pool, UnusedPoolProps> {
  impliedRate: BigNumber;
  targetPerPT: BigNumber;
  targetBalance: BigNumber;
  pTBalance: BigNumber;
  scale: BigNumber;
  ts: BigNumber;
  underlyingVolume: BigNumber;
  lpShareTotalSupply: BigNumber;
  initScale: BigNumber;
  series: SeriesInitialized & {
    targetBalance: BigNumber;
    cap: BigNumber;
  };
  autoRoller?: AutoRoller & {
    targetDuration: BigNumber;
    maturity: dayjs.Dayjs;
    rlvYTBalance: BigNumber;
    rlvLPSharesBalance: BigNumber;
    rlvTargetBalance: BigNumber;
  };
}

function getPoolTVL(pool: PoolWithData, underlyingPrice: number): BigNumber | null {
  return pool.targetPerPT
    ? pool.pTBalance.times(pool.targetPerPT).plus(pool.targetBalance).times(pool.scale).times(underlyingPrice)
    : null;
}

export async function getPools(): Promise<GetPoolResult[]> {
  const now = dayjs();
  const [pools, adapterBuilder, tokenBuilder, rlvBuilder] = await Promise.all([
    graphApi.getPools(getNetwork()),
    getContractBuilder("BaseAdapter"),
    getContractBuilder("Token"),
    getContractBuilder("AutoRoller"),
  ]);

  // TODO(andrea): filter by active series on the backend
  const _relevantPools = pools.filter((p) => p.autoRoller || p.series.maturity.isAfter(now));
  // Filter out pools from test adapters
  const relevantPools = _relevantPools.filter(
    (p) => !TEST_ADAPTER_ADDRESSES.includes(ethers.utils.getAddress(p.series.adapter))
  );
  // Filter out deprecated adapters
  const validPools = relevantPools.filter(
    (p) => !DEPRECATED_ADAPTERS.includes(p.series.adapter.toLowerCase())
  );

  const _rates = yieldApi.getLatestRates(validPools.map((p) => p.series.targetName));
  const _prices = yieldApi.getLatestPrices(
    validPools.map((p) => p.series.target).concat(validPools.map((p) => p.series.underlying))
  );

  const _pools = Promise.all(
    validPools.map(async (pool) => {
      const [
        _scale,
        _balance,
        cap,
        _totalSupply,
        targetDuration,
        rlvMaturity,
        lastSettle,
        cooldown,
        rlvYTBalance,
        rlvTargetBalance,
        lpShareBalance,
      ] = await Promise.all([
        adapterBuilder(pool.series.adapter).callStatic.scale(),
        tokenBuilder(pool.series.target).balanceOf(pool.series.adapter),
        chainApi.getAdapterCap(pool.series),
        tokenBuilder(pool.address).totalSupply(),
        pool.autoRoller ? chainApi.getRLVTargetDuration(pool.autoRoller.address) : null,
        // TODO: We should handle this properly in our subgraph. Since we don't have a
        // Settled event, we need to explore using the SeriesSettled event of the divider instead.
        pool.autoRoller ? rlvBuilder(pool.autoRoller.address).maturity() : null,
        pool.autoRoller ? rlvBuilder(pool.autoRoller.address).lastSettle() : null,
        // TODO: We should handle this properly in our subgraph. It seems our current handling of the
        // ParamChanged event is not correct.
        pool.autoRoller ? rlvBuilder(pool.autoRoller.address).cooldown() : null,
        pool.autoRoller ? tokenBuilder(pool.series.yt).balanceOf(pool.autoRoller.address) : null,
        pool.autoRoller ? tokenBuilder(pool.series.target).balanceOf(pool.autoRoller.address) : null,
        pool.autoRoller ? tokenBuilder(pool.address).balanceOf(pool.autoRoller.address) : null,
      ]);

      const scale = ethersToBn(_scale, BASE_PRECISION);
      const totalSupply = ethersToBn(_totalSupply, pool.decimals);

      const targetPerPT = calculateTargetPerPT(
        pool.pTBalance,
        pool.targetBalance,
        totalSupply,
        pool.initScale,
        scale,
        pool.ts,
        pool.series.maturity.unix()
      );

      return {
        ...pool,
        targetPerPT,
        scale,
        totalSupply,
        autoRoller: pool.autoRoller
          ? {
              ...pool.autoRoller,
              // We cast here since if the the pool is an RLV, then all of these are not null.
              targetDuration: targetDuration as BigNumber,
              maturity: dayjs.unix(rlvMaturity.toNumber()).utc() as dayjs.Dayjs,
              lastSettle: dayjs.unix(lastSettle.toNumber()).utc() as dayjs.Dayjs,
              cooldown: dayjs.duration(cooldown.toNumber(), "second") as ReturnType<typeof dayjs.duration>,
              rlvYTBalance: ethersToBn(rlvYTBalance, pool.series.decimals) as BigNumber,
              rlvLPSharesBalance: ethersToBn(lpShareBalance, pool.decimals) as BigNumber,
              rlvTargetBalance: ethersToBn(rlvTargetBalance, pool.decimals) as BigNumber,
            }
          : undefined,
        series: {
          ...pool.series,
          targetBalance: ethersToBn(_balance, pool.series.decimals),
          cap,
        },
      };
    })
  );

  const [poolsWithData, rates, prices] = await Promise.all([_pools, _rates, _prices]);

  return (
    poolsWithData
      // FIXME: This is a patch until we properly cache cooldown in the subgraph and then we
      // can filter before fetching the data to avoid the extra calls.
      .filter((p) => !p.autoRoller || p.series.maturity.add(p.autoRoller.cooldown).isAfter(now))
      .map((p: PoolWithData) => {
        const underlyingPrice = prices[p.series.underlyingName];
        const targetData = rates[p.series.targetName];

        const poolApy =
          p.targetPerPT && targetData?.apyBase
            ? calculatePoolApy(p, p.series.issuance, p.series.maturity, targetData?.apyBase, p.scale)
            : null;

        const targetPerPT = calculateTargetPerPT(
          p.pTBalance,
          p.targetBalance,
          p.lpShareTotalSupply,
          p.initScale,
          p.scale,
          p.ts,
          p.series.maturity.unix()
        );

        const rlvOnCooldown = p.autoRoller ? isOnCooldown(p.autoRoller.maturity) : false;
        const rlvApy =
          p.autoRoller && poolApy && targetData?.apyBase && !rlvOnCooldown
            ? calculateRlvApy({
                lpShareTotalSupply: p.lpShareTotalSupply,
                rlvLPBalance: p.autoRoller.rlvLPSharesBalance,
                rlvYTBalance: p.autoRoller.rlvYTBalance,
                poolApy,
                scale: p.scale,
                poolTargetBalance: p.targetBalance,
                poolPTBalance: p.pTBalance,
                targetPerPT,
                targetApy: targetData.apyBase,
              })
            : null;

        const tvl =
          p.autoRoller && rlvOnCooldown
            ? p.autoRoller.rlvTargetBalance.times(underlyingPrice ?? 0)
            : getPoolTVL(p, underlyingPrice ?? 0);
        return {
          ...p,
          apy: rlvOnCooldown ? new BigNumber(targetData.apyBase) : rlvApy ?? poolApy,
          tvl,
        };
      })
  );
}

export interface PoolLiquidity {
  targetBalance: BigNumber;
  pTBalance: BigNumber;
}

export async function getPoolLiquidity(series: SeriesInitialized, pool: Pool): Promise<PoolLiquidity> {
  const vault = await getContract("Vault");
  const [tokens, balances] = await vault.getPoolTokens(pool.poolId);
  const tIdx = tokens.findIndex((t: string) => t.toLowerCase() === series.target.toLowerCase());

  const targetBalance = ethersToBn(balances[tIdx], series.decimals);
  const pTBalance = ethersToBn(balances[1 - tIdx], series.decimals);

  return { targetBalance, pTBalance };
}

export async function getPoolInitScale(pool: Pool): Promise<BigNumber> {
  const provider = getProvider(getNetwork());
  return new BigNumber(await provider.getStorageAt(pool.address, SPACE_INIT_SCALE_SLOT_NUMBER)).div(
    new BigNumber(10).pow(BASE_PRECISION)
  );
}

export async function getPoolTimestretch(pool: Pool): Promise<BigNumber> {
  const space = await getContractByAddressAndAbi(pool.address, "Space");
  return new BigNumber(1).div(ethersToBn(await space.ts(), BASE_PRECISION));
}

interface TargetForIssuanceParams {
  issuanceFee: BigNumber;
  targetAmount: BigNumber;
  scale: BigNumber;
  targetBalance: BigNumber;
  pTBalance: BigNumber;
}

export function getTargetForIssuance({
  issuanceFee,
  targetAmount,
  scale,
  targetBalance,
  pTBalance,
}: TargetForIssuanceParams): BigNumber {
  const fee = new BigNumber(1).minus(issuanceFee);
  return targetAmount.times(pTBalance.div(scale.times(fee).times(targetBalance).plus(pTBalance)));
}

async function _getBuyYTTargetToBorrow(
  targetInForYTs: string,
  series: SeriesWithPool
): Promise<BigNumber | null> {
  const provider = getProvider(getNetwork());

  const ifee = series.issuanceFee;
  const [scale, space, initScale] = await Promise.all([
    getScale(series.adapter),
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
  const ts = ethersToBn(_ts, BASE_PRECISION);
  const g2 = ethersToBn(_g2, BASE_PRECISION);

  const fluxerArgs = {
    ttm: ttm.toString(),
    ts: ts.toString(),
    g2: g2.toString(),
    scale: scale.toString(),
    initScale: initScale.toString(),
    ifee: ifee.toString(),
    ptReserves: reserves.pTBalance.toString(),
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
