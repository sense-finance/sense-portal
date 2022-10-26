import { DefiLlamaData } from "@/types/models";
import BigNumber from "bignumber.js";
import { fetchJson } from ".";
import { DEFI_LLAMA_APY_OVERVIEW_ENDPOINT } from "../constants";
import { getContractBuilder } from "../contracts";
import { isNotNullable, targetToTicker } from "../utils";

let apyOverviewCache;

async function getAPYOverview(
  symbol: string
): Promise<(Omit<DefiLlamaData, "rewardTokens"> & { rewardTokens: string[] }) | null> {
  if (!apyOverviewCache) {
    const { data } = await fetchJson(DEFI_LLAMA_APY_OVERVIEW_ENDPOINT);
    apyOverviewCache = data;
  }

  const yieldData = apyOverviewCache
    .filter((y) => y.symbol === targetToTicker(symbol).toUpperCase())
    // If there are multiple matches, take the one with the largest TVL since that'll be the base-level protocol
    // (for example, EULER might use `stETH` as a symbol for a pool, but that's going to have less `stETH` TVL than LiDO)
    .reduce((acc, cur) => (acc === null ? cur : cur.tvlUsed > acc.tvlUsed ? cur : acc), null);

  return yieldData;
}

export async function getYieldData(symbol: string): Promise<DefiLlamaData | null> {
  if (!apyOverviewCache) {
    const { data } = await fetchJson(DEFI_LLAMA_APY_OVERVIEW_ENDPOINT);
    apyOverviewCache = data;
  }

  const yieldData = await getAPYOverview(symbol);

  if (!yieldData) return null;

  const tokenBuilder = await getContractBuilder("Token");
  const rewardTokens = await Promise.all(
    (yieldData.rewardTokens ?? []).map((tokenAddress: string) =>
      tokenBuilder(tokenAddress)
        .symbol()
        .then((symbol: string) => ({ symbol, address: tokenAddress, accrued: new BigNumber(0) }))
        .catch(() => undefined)
    )
  );

  return {
    ...yieldData,
    rewardTokens: rewardTokens.filter(isNotNullable),
  };
}
