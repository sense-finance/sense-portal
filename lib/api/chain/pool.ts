import BigNumber from "bignumber.js";

import { dayjs } from "@/lib/dayjs";
import { getContract, getContractBuilder } from "@/lib/contracts";
import { Pool, SeriesInitialized } from "@/types/models";
import { ethersToBn } from "@/lib/bignumber";
import { graphApi, backendApi, chainApi } from "@/lib/api";
import { getBlockFinder } from "@/lib/chain/utils";
import { getNetwork } from "@/lib/network";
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

export async function getPools(): Promise<GetPoolResult[]> {
  const now = dayjs().unix();
  const aDayAgo = dayjs().subtract(1, "day").unix();
  const [pools, vault, spaceBuilder, adapterBuilder, dayAgoBlock] = await Promise.all([
    graphApi.getPools(),
    getContract("Vault"),
    getContractBuilder("Space"),
    getContractBuilder("BaseAdapter"),
    getBlockFinder(getNetwork()).getNearestBlockAfterTimestamp(aDayAgo),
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
      ]);
      const _pastProm = Promise.all([
        vault.getPoolTokens(pool.poolId, { blockTag: dayAgoBlock.number }),
        space.totalSupply({ blockTag: dayAgoBlock.number }),
      ]).catch(() => [undefined, undefined]);
      // This can fail if the space is newly deployed. We cheat a bit and pass it the current
      // balances, so the calculations below stay the same.
      // Ideally we'd start from `max(spaceDeployBlock, dayAgoBlock.number), but
      // finding the deploy block is expensive. We can consider caching it in the future.
      const [tokenBalances, _lpBalance, zIndex, scale] = await _latestProm;
      let [pastTokenBalances, _pastLpBalance] = await _pastProm;
      if (!pastTokenBalances && !_pastLpBalance) {
        pastTokenBalances = tokenBalances;
        _pastLpBalance = _lpBalance;
      }

      const lpBalance = ethersToBn(_lpBalance, pool.decimals);
      const targetBalance = ethersToBn(tokenBalances.balances[1 - zIndex], pool.series.decimals);
      const zeroBalance = ethersToBn(tokenBalances.balances[zIndex], pool.series.decimals);
      const targetPerZero = await chainApi.getZeroPrice(
        space,
        pool.poolId,
        pool.series.zero,
        pool.series.target,
        tokenBalances.balances[zIndex],
        tokenBalances.balances[1 - zIndex]
      );
      const issuanceFee = new BigNumber(pool.series.issuanceFee);
      const currentValuePerShare = targetBalance.plus(zeroBalance).div(lpBalance);
      const pastLpBalance = ethersToBn(_pastLpBalance, pool.decimals);
      const pastTargetBalance = ethersToBn(pastTokenBalances.balances[1 - zIndex], pool.series.decimals);
      const pastZeroBalance = ethersToBn(pastTokenBalances.balances[zIndex], pool.series.decimals);
      const pastValuePerShare = pastTargetBalance.plus(pastZeroBalance).div(pastLpBalance);
      return {
        ...pool,
        targetPerZero,
        targetBalance,
        zeroBalance,
        lpBalance,
        scale: ethersToBn(scale, SENSE_FIXED_PRECISION),
        feeApy: currentValuePerShare.div(pastValuePerShare).pow(ONE_YEAR_DAYS),
        series: { ...pool.series, maturity: dayjs.unix(pool.series.maturity), issuanceFee },
      };
    })
  );
  const [poolsWithData, prices] = await Promise.all([_pools, _prices]);
  return poolsWithData.map((p) => {
    const targetPrice = prices[p.series.targetName];
    const zeroImpliedRate = getImpreciseImpliedRate(
      p.targetPerZero.times(p.scale),
      new BigNumber(1),
      p.series.maturity
    );
    const total = p.lpBalance.plus(p.zeroBalance).plus(p.targetBalance);
    return {
      ...p,
      apy:
        targetPrice &&
        p.lpBalance
          .times(p.feeApy)
          .plus(p.targetBalance.times(targetPrice.earn))
          .plus(p.zeroBalance.times(zeroImpliedRate))
          .div(total),
      tvl: targetPrice && p.zeroBalance.times(p.targetPerZero).plus(p.targetBalance).times(targetPrice.price),
    };
  });
}
