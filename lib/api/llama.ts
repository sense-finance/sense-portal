import { ApyDetails } from "@/types/models";
import { fetchJson } from ".";
import { getContractBuilder } from "../contracts";
import { isNotNullable, targetToTicker } from "../utils";
import { isMorphoToken } from "@/lib/utils";

const DEFI_LLAMA_APY_OVERVIEW_ENDPOINT = `https://yields.llama.fi/pools`;
const DEFI_LLAMA_HISTORICAL_APY_ENDPOINT = (poolKey: string): string =>
  `https://yields.llama.fi/chart/${poolKey}`;

const DEFI_LLAMA_MORPHO_POOL_KEY = `1e6a12f5-687c-4ce6-8416-af38f17954ea`;
const DEFI_LLAMA_MORPHO_APY_ENDPOINT = DEFI_LLAMA_HISTORICAL_APY_ENDPOINT(DEFI_LLAMA_MORPHO_POOL_KEY);
const DEFI_LLAMA_LATEST_PRCE_ENDPOINT = "https://coins.llama.fi/prices/current/";

function getLlamaProjectIdBySymbol(symbol: string): string {
  if (isMorphoToken(symbol)) {
    return `morpho-${symbol[1] === "a" ? "aave" : "compound"}`;
  }
  return symbol;
}

interface DefiLlamaApyOverview {
  chain: string;
  project: string;
  symbol: string;
  tvlUsd: number;
  apyBase: number | null;
  apyReward: number | null;
  apy: number;
  rewardTokens: string[] | null;
  underlyingTokens: string[] | null;
}

export interface DefiLlamaData {
  chain: string;
  project: string;
  symbol: string;
  tvlUsd: number;
  apy: number;
  apyDetails: ApyDetails | null;
}

let apyOverviewCache: DefiLlamaApyOverview[];
export async function getYieldData(symbol: string): Promise<DefiLlamaData | null> {
  if (!apyOverviewCache) {
    const { data } = await fetchJson(DEFI_LLAMA_APY_OVERVIEW_ENDPOINT);
    apyOverviewCache = data;
  }

  const yieldData = apyOverviewCache
    .filter((y) => {
      const matchesSymbol = y.symbol === targetToTicker(symbol).toUpperCase();
      // It turns out that the symbols for morpho tokens in DeFiLlama are not `m{a,c}<underlying>`,
      // but rather just <underlying>. Thus, we first need to filter by the project, which has the
      // form `morpho-{aave,compound}`.
      const matchesProject =
        getLlamaProjectIdBySymbol(symbol) === y.project && y.symbol === symbol.slice(2).toUpperCase();
      return matchesSymbol || matchesProject;
    })
    // If there are multiple matches, take the one with the largest TVL since that'll be the base-level protocol
    // (for example, EULER might use `stETH` as a symbol for a pool, but that's going to have less `stETH` TVL than LiDO)
    .reduce<DefiLlamaApyOverview | null>(
      (acc, cur) => (acc === null ? cur : cur.tvlUsd > acc.tvlUsd ? cur : acc),
      null
    );

  // We couldn't find yield information for this symbol.
  if (!yieldData) return null;

  const tokenBuilder = await getContractBuilder("Token");
  const rewardTokens = await Promise.all(
    (yieldData.rewardTokens ?? []).map((tokenAddress: string) =>
      tokenBuilder(tokenAddress)
        .symbol()
        .then((symbol: string) => ({ symbol, address: tokenAddress }))
        .catch(() => undefined)
    )
  );

  return {
    ...yieldData,
    apyDetails:
      yieldData.apyBase && yieldData.apyReward
        ? {
            apyBase: yieldData.apyBase,
            apyReward: yieldData.apyReward,
            rewardTokens: rewardTokens.filter(isNotNullable),
          }
        : null,
  };
}

export async function getLatestPrices(tokenAddresses: string[]): Promise<{ [ticker: string]: number }> {
  if (tokenAddresses.length === 0) return {};
  const uniqueTokenAddresses = [...new Set(tokenAddresses)];

  const { coins } = await fetchJson(
    `${DEFI_LLAMA_LATEST_PRCE_ENDPOINT}${uniqueTokenAddresses.map((t) => `ethereum:${t},`)}`
  );

  const coinsObjs: { symbol: string; price: number }[] = Object.values(coins);
  const prices = coinsObjs.reduce((acc, c) => {
    acc[c.symbol] = c.price;
    return acc;
  }, {});

  return prices;
}
