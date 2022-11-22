import { ApyDetails } from "@/types/models";
import { fetchJson } from ".";
import { findAddress, getContractBuilder } from "../contracts";
import { getTargetUnderlying, getTickerMetadata, isNotNullable, targetToTicker } from "../utils";
import { isMorphoToken } from "@/lib/utils";
import { tickerMeta } from "../meta/ticker";
import { getNetwork } from "../network";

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
  const meta = getTickerMetadata(symbol);
  if (meta) {
    return meta.protocol;
  }
  return symbol;
}

interface ProtocolApyOverview {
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
  rewardTokens: {
    token: string;
    symbol: string;
  }[];
}

function getProtocolBySymbol(protocols: ProtocolApyOverview[], symbol: string): ProtocolApyOverview | null {
  let highestTvlProtocol: ProtocolApyOverview | null = null;
  // We need to optimize here because we can't ask the the DeFi Llama API
  // to filter for us, so this is the bottleneck of this feature.
  for (const protocol of protocols) {
    const isOnEthereum = protocol.chain === "Ethereum";
    const underlying = getTargetUnderlying(targetToTicker(symbol));
    const matchesUnderlying = protocol.symbol.toUpperCase() === underlying?.toUpperCase();
    const isSupportedProject = getLlamaProjectIdBySymbol(symbol) === protocol.project;

    if (isOnEthereum && matchesUnderlying) {
      // Stop if we find a perfect match since we know this is
      // the protocol we care about. Ex: stETH -> Lido, maDAI -> Morpho-Aave.
      if (isSupportedProject) return protocol;

      // If there are multiple matches, take the one with the largest TVL since
      // that'll be the base-level protocol (for example, EULER might use `stETH`
      // as a symbol for a pool, but that's going to have less `stETH` TVL than LiDO).
      if (highestTvlProtocol === null || protocol.tvlUsd > highestTvlProtocol.tvlUsd) {
        highestTvlProtocol = protocol;
      }
    }
  }

  return highestTvlProtocol;
}

let apyOverviewCache: ProtocolApyOverview[];
export async function getYieldData(symbol: string): Promise<DefiLlamaData | null> {
  if (!apyOverviewCache) {
    const { data } = await fetchJson(DEFI_LLAMA_APY_OVERVIEW_ENDPOINT);
    apyOverviewCache = data;
  }

  const yieldData = getProtocolBySymbol(apyOverviewCache, symbol);

  // We couldn't find yield information for this symbol.
  if (!yieldData) return null;

  const [tokenBuilder, morphoAddress] = await Promise.all([
    getContractBuilder("Token"),
    findAddress("MORPHO", getNetwork()),
  ]);

  const _rewardTokens = yieldData.rewardTokens ?? [];
  // Defi llama does not list MORPHO in the reward tokens.
  const rewardTokenAddresses = isMorphoToken(symbol) ? [..._rewardTokens, morphoAddress] : _rewardTokens;
  const rewardTokens = await Promise.all(
    rewardTokenAddresses.map((token: string) =>
      tokenBuilder(token)
        .symbol()
        .then((symbol: string) => ({ symbol, token }))
        .catch(() => undefined)
    )
  );

  return {
    ...yieldData,
    rewardTokens: rewardTokens.filter(isNotNullable),
    apyDetails:
      yieldData.apyBase && yieldData.apyReward
        ? {
            apyBase: yieldData.apyBase,
            apyReward: yieldData.apyReward,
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
