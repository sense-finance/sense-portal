import BigNumber from "bignumber.js";

import { dayjs } from "@/lib/dayjs";
import { getContract, getContractBuilder } from "@/lib/contracts";
import { Pool, SeriesInitialized } from "@/types/models";
import { ethersToBn } from "@/lib/bignumber";
import { graphApi, backendApi, chainApi } from "@/lib/api";
import { getBlockFinder } from "@/lib/chain/utils";
import { ONE_YEAR_DAYS, SENSE_FIXED_PRECISION } from "@/lib/constants";
import { getImpreciseImpliedRate } from "./position";
interface GetPoolResult extends Pool {
  series: SeriesInitialized;
  tvl?: BigNumber;
  apy?: BigNumber;
  targetPerZero: BigNumber;
  targetBalance: BigNumber;
  zeroBalance: BigNumber;
}

interface PoolBalance {
  target: BigNumber;
  zero: BigNumber;
}

export function calculatePoolApy(
  ts: BigNumber,
  targetPerZero: BigNumber,
  targetPrice: number,
  scale: BigNumber,
  maturity: dayjs.Dayjs,
  balance: PoolBalance,
  pastBalance: PoolBalance
) {
  // Can overflow at maturity
  try {
    const ttm = maturity.diff();
    const a = new BigNumber(1).minus(ts).times(ttm);
    // "Current" invariant using past reserves (the invariant as if time were the only factor)
    const timeOnlyInvariant = new BigNumber(pastBalance.zero.toNumber() ** a.toNumber()).plus(
      pastBalance.target.toNumber() ** a.toNumber()
    );

    // True current invariant (factors in changes due to time and fees)
    const invariant = new BigNumber(balance.zero.toNumber() ** a.toNumber()).plus(
      balance.target.toNumber() ** a.toNumber()
    );

    // Invariant growth due only to fees
    const growthFromFees = invariant.div(timeOnlyInvariant).pow(ONE_YEAR_DAYS);
    const zeroImpliedRate = getImpreciseImpliedRate(targetPerZero.times(scale), new BigNumber(1), maturity);
    const targetInUnderlying = balance.target.times(scale);
    const zeroInUnderlying = balance.zero.times(targetPerZero).times(scale);
    const total = zeroInUnderlying.plus(targetInUnderlying);
    const weightedZeroApy = zeroImpliedRate.times(zeroInUnderlying.div(total));
    const weightedTargetApy = new BigNumber(targetPrice).times(targetInUnderlying.div(total));
    // Take the apy as the weighted sum of the Target and Zero APYs, amplified by the grwoth
    // from fees (which in effect densify the LP shares, and make each redeemable for more Zeros/Target).
    return weightedZeroApy.plus(weightedTargetApy).times(growthFromFees);
  } catch (e) {
    return new BigNumber(0);
  }
}

export async function getPools(): Promise<GetPoolResult[]> {
  const now = dayjs().unix();
  const aDayAgo = dayjs().subtract(1, "day").unix();
  const [pools, vault, spaceBuilder, adapterBuilder, dayAgoBlock] = await Promise.all([
    graphApi.getPools(),
    getContract("Vault"),
    getContractBuilder("Space"),
    getContractBuilder("BaseAdapter"),
    getBlockFinder().getNearestBlockAfterTimestamp(aDayAgo),
  ]);
  // TODO(andrea): filter by active series on the backend
  const relevantPools = pools.filter((p) => p.series.maturity > now);
  const _prices = backendApi.getLatestRates(pools.map((p) => p.series.targetName));
  const _pools = Promise.all(
    relevantPools.map(async (pool) => {
      const space = spaceBuilder(pool.address);
      const _latestProm = Promise.all([
        vault.getPoolTokens(pool.poolId),
        space.totalSupply(),
        space.zeroi(),
        adapterBuilder(pool.series.adapter).callStatic.scale(),
        space.ts(),
      ]);
      const _pastProm = Promise.all([
        vault.getPoolTokens(pool.poolId, { blockTag: dayAgoBlock.number }),
      ]).catch(() => [undefined, undefined, undefined]);
      // This can fail if the space is newly deployed. We cheat a bit and pass it the current
      // balances, so the calculations below stay the same.
      // Ideally we'd start from `max(spaceDeployBlock, dayAgoBlock.number), but
      // finding the deploy block is expensive. We can consider caching it in the future.
      const [tokenBalances, _lpBalance, zIndex, _scale, ts] = await _latestProm;
      const [_pastTokenBalances] = await _pastProm;

      const scale = ethersToBn(_scale, SENSE_FIXED_PRECISION);
      const targetBalance = ethersToBn(tokenBalances.balances[1 - zIndex], pool.series.decimals);
      const zeroBalance = ethersToBn(tokenBalances.balances[zIndex], pool.series.decimals);

      const pastFetchFailed = !_pastTokenBalances || !_scale;
      const pastTokenBalances = pastFetchFailed ? tokenBalances : _pastTokenBalances;

      const _pastTargetBalance = pastTokenBalances.balances[1 - zIndex];
      const _pastZeroBalance = pastTokenBalances.balances[zIndex];
      const pastTargetBalance =
        pastFetchFailed || _pastTargetBalance.isZero()
          ? targetBalance
          : ethersToBn(_pastTargetBalance, pool.series.decimals);
      const pastZeroBalance =
        pastFetchFailed || _pastZeroBalance.isZero()
          ? zeroBalance
          : ethersToBn(pastTokenBalances.balances[zIndex], pool.series.decimals);

      const targetPerZero = await chainApi.getZeroPrice(
        space,
        pool.poolId,
        pool.series.zero,
        pool.series.target,
        tokenBalances.balances[zIndex],
        tokenBalances.balances[1 - zIndex]
      );

      return {
        ...pool,
        targetPerZero,
        targetBalance,
        zeroBalance,
        pastTargetBalance,
        pastZeroBalance,
        scale,
        ts,
        series: {
          ...pool.series,
          maturity: dayjs.unix(pool.series.maturity),
          issuanceFee: new BigNumber(pool.series.issuanceFee),
        },
      };
    })
  );
  const [poolsWithData, prices] = await Promise.all([_pools, _prices]);
  return poolsWithData.map((p) => {
    const targetPrice = prices[p.series.targetName];

    const apy = calculatePoolApy(
      ethersToBn(p.ts, SENSE_FIXED_PRECISION),
      p.targetPerZero,
      targetPrice?.earn ?? 0,
      p.scale,
      p.series.maturity,
      { zero: p.zeroBalance, target: p.targetBalance },
      { zero: p.pastZeroBalance, target: p.pastTargetBalance }
    );
    return {
      ...p,
      apy,
      tvl: targetPrice && p.zeroBalance.times(p.targetPerZero).plus(p.targetBalance).times(targetPrice.price),
    };
  });
}
