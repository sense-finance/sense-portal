import BigNumber from "bignumber.js";
import invariant from "tiny-invariant";

import { dayjs } from "@/lib/dayjs";
import { getContract, getContractBuilder } from "@/lib/contracts";
import { Pool, SeriesInitialized } from "@/types/models";
import { ethersToBn } from "@/lib/bignumber";
import { graphApi, backendApi, chainApi } from "@/lib/api";

export async function getPools(): Promise<(Pool & { series: SeriesInitialized; tvl?: BigNumber })[]> {
  const now = dayjs().unix();
  const [pools, vault, spaceBuilder] = await Promise.all([
    graphApi.getPools(),
    getContract("Vault"),
    getContractBuilder("Space"),
  ]);
  const _prices = backendApi.getLatestRates(pools.map((p) => p.series.targetName));
  const _pools = Promise.all(
    // TODO(andrea): filter by active series on the backend
    pools
      .filter((p) => p.series.maturity > now)
      .map(async (pool) => {
        const tokenBalances = await vault.getPoolTokens(pool.poolId);
        const zIndex = tokenBalances.tokens.findIndex(
          (t: string) => t.toLowerCase() === pool.series.zero.toLowerCase()
        );
        invariant(zIndex !== -1, "Could not find token that matches zero in pool");
        const targetBalance = ethersToBn(tokenBalances.balances[1 - zIndex], pool.series.decimals);
        const zeroBalance = ethersToBn(tokenBalances.balances[zIndex], pool.series.decimals);
        const targetPerZero = await chainApi.getZeroPrice(
          spaceBuilder(pool.address),
          pool.poolId,
          pool.series.zero,
          pool.series.target,
          tokenBalances.balances[zIndex],
          tokenBalances.balances[1 - zIndex]
        );
        const issuanceFee = new BigNumber(pool.series.issuanceFee);
        return {
          poolId: pool.poolId,
          address: pool.address,
          decimals: pool.decimals,
          targetPerZero,
          targetBalance,
          zeroBalance,
          series: { ...pool.series, maturity: dayjs.unix(pool.series.maturity), issuanceFee },
        };
      })
  );
  const [poolsWithData, prices] = await Promise.all([_pools, _prices]);
  return poolsWithData.map((p) => ({
    ...p,
    tvl:
      prices[p.series.targetName] &&
      p.zeroBalance.times(p.targetPerZero).plus(p.targetBalance).times(prices[p.series.targetName].price),
  }));
}
