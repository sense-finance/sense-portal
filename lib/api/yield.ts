import { ApyDetails } from "@/types/models";
import { fetchJson } from ".";
import { findAddress, getContractBuilder } from "../contracts";
import { getTargetUnderlying, getTickerMetadata, isNotNullable, targetToTicker } from "../utils";
import { isMorphoToken } from "@/lib/utils";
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
    return meta.project;
  }
  return symbol;
}

interface ApyOverview {
  chain: string;
  project: string;
  symbol: string;
  tvlUsd: number;
  poolMeta: string;
  apyBase: number | null;
  apyReward: number | null;
  apy: number;
  rewardTokens: string[] | null;
  underlyingTokens: string[] | null;
}

export interface YieldData {
  chain: string;
  project: string;
  targetSymbol: string;
  underlyingSymbol: string;
  tvlUsd: number;
  apy: number;
  apyBase: number;
  apyDetails: ApyDetails | null;
  rewardTokens: {
    token: string;
    symbol: string;
  }[];
}

function getProtocolBySymbol(protocols: ApyOverview[], symbol: string): ApyOverview | null {
  // We need to optimize here because we can't ask the the DeFi Llama API
  // to filter for us, so this is the bottleneck of this feature.
  for (const protocol of protocols) {
    const isOnEthereum = protocol.chain === "Ethereum";
    const underlying = getTargetUnderlying(targetToTicker(symbol));
    const matchesUnderlying = protocol.symbol.toUpperCase() === underlying?.toUpperCase();
    const isSupportedProject = getLlamaProjectIdBySymbol(symbol) === protocol.project;

    // The only way we can filter IDLE tranches is by pool meta.
    // If the field is not present, we can omit it from the filter.
    const poolMeta = getTickerMetadata(symbol)?.poolMeta;
    const matchesPoolMeta = poolMeta ? poolMeta === protocol.poolMeta : true;

    if (isOnEthereum && matchesUnderlying && isSupportedProject && matchesPoolMeta) {
      // Stop if we find a perfect match since we know this is
      // the protocol we care about. Ex: stETH -> Lido, maDAI -> Morpho-Aave.
      return protocol;
    }
  }

  return null;
}

let apyOverviewCache: ApyOverview[];
export async function getYieldData(symbol: string): Promise<YieldData | null> {
  if (!apyOverviewCache) {
    const { data } = await fetchJson(DEFI_LLAMA_APY_OVERVIEW_ENDPOINT);
    apyOverviewCache = data;
  }

  const yieldData = getProtocolBySymbol(apyOverviewCache, symbol);

  // We couldn't find yield information for this symbol.
  if (!yieldData) return null;

  const [tokenBuilder, morphoAddress] = await Promise.all([
    getContractBuilder("Token"),
    isMorphoToken(symbol) ? findAddress("MORPHO", getNetwork()) : null,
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
    targetSymbol: symbol,
    underlyingSymbol: yieldData.symbol,
    rewardTokens: rewardTokens.filter(isNotNullable),
    apyBase: yieldData.apyBase || yieldData.apy,
    apyDetails:
      yieldData.apyBase && yieldData.apyReward
        ? {
            apyBase: yieldData.apyBase,
            apyReward: yieldData.apyReward,
          }
        : null,
  };
}

export async function getLatestRate(symbol: string): Promise<YieldData> {
  const rateDetails = await getYieldData(symbol);
  if (!rateDetails) throw new Error(`Unable to fetch latest rate for ${symbol}`);
  return rateDetails;
}

export async function getLatestRates(symbols: string[]): Promise<{ [symbol: string]: YieldData }> {
  const ratesResponses = await Promise.allSettled(
    symbols.map(async (symbol) => ({ [symbol]: await getLatestRate(symbol) }))
  );
  const rates = ratesResponses.reduce(
    (acc, rateDetail) => (rateDetail.status === "rejected" ? acc : { ...acc, ...rateDetail.value }),
    {}
  );
  return rates;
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
