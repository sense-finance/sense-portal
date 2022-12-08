import { ApyDetails, Timeseries } from "@/types/models";
import { fetchJson } from ".";
import { findAddress, getContractBuilder } from "../contracts";
import { getTargetUnderlying, getTickerMetadata, isNotNullable, targetToTicker } from "../utils";
import { isMorphoToken } from "@/lib/utils";
import { getNetwork } from "../network";
import dayjs from "dayjs";

const DEFI_LLAMA_APY_OVERVIEW_ENDPOINT = `https://yields.llama.fi/pools`;
const DEFI_LLAMA_HISTORICAL_APY_ENDPOINT = (poolKey: string): string =>
  `https://yields.llama.fi/chart/${poolKey}`;

const DEFI_LLAMA_LATEST_PRCE_ENDPOINT = "https://coins.llama.fi/prices/current/";

function getLlamaProjectIdBySymbol(symbol: string): string {
  const meta = getTickerMetadata(symbol);
  if (meta) {
    return meta.project;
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
  pool: string;
}

interface ProtocolApyHistoricalItem {
  apy: number;
  apyBase: number | null;
  apyReward: number | null;
  timestamp: string;
  tvlUsd: number;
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

interface Rate {
  daily: [string, number][];
  protocol: string;
  underlying: string;
  latest: number;
}

interface RatesResult {
  [ticker: string]: Rate;
}

function getProtocolBySymbol(protocols: ProtocolApyOverview[], symbol: string): ProtocolApyOverview | null {
  // We need to optimize here because we can't ask the the DeFi Llama API
  // to filter for us, so this is the bottleneck of this feature.
  for (const protocol of protocols) {
    const isOnEthereum = protocol.chain === "Ethereum";
    const underlying = getTargetUnderlying(targetToTicker(symbol));
    const matchesUnderlying = protocol.symbol.toUpperCase() === underlying?.toUpperCase();
    const isSupportedProject = getLlamaProjectIdBySymbol(symbol) === protocol.project;

    if (isOnEthereum && matchesUnderlying && isSupportedProject) {
      // Stop if we find a perfect match since we know this is
      // the protocol we care about. Ex: stETH -> Lido, maDAI -> Morpho-Aave.
      return protocol;
    }
  }

  return null;
}

let apyOverviewCache: ProtocolApyOverview[];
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

const historicalApyCache: { [key: string]: ProtocolApyHistoricalItem[] } = {};
export async function getTimeseries(
  symbol: string,
  startTime: dayjs.Dayjs = dayjs().subtract(1, "years"),
  endTime: dayjs.Dayjs = dayjs()
): Promise<Timeseries | null> {
  if (!apyOverviewCache) {
    const { data } = await fetchJson(DEFI_LLAMA_APY_OVERVIEW_ENDPOINT);
    apyOverviewCache = data;
  }

  const yieldData = getProtocolBySymbol(apyOverviewCache, symbol);

  // We couldn't find yield information for this symbol.
  if (!yieldData) return null;

  const { pool: poolId } = yieldData;

  if (!historicalApyCache[symbol]) {
    const { data } = await fetchJson(DEFI_LLAMA_HISTORICAL_APY_ENDPOINT(poolId));
    historicalApyCache[symbol] = data;
  }

  return historicalApyCache[symbol]
    .filter(({ timestamp }) => dayjs(timestamp).isAfter(startTime) && dayjs(timestamp).isBefore(endTime))
    .map(({ timestamp, apyBase, apy, tvlUsd }) => [timestamp, apyBase || apy, tvlUsd]);
}

export async function getLatestRate(symbol: string): Promise<YieldData> {
  const rateDetails = await getYieldData(symbol);
  if (!rateDetails) throw new Error(`Unable to fetch latest rate for ${symbol}`);
  return rateDetails;
}

export async function getLatestRates(symbols: string[]): Promise<{ [symbol: string]: YieldData }> {
  return Promise.all(symbols.map(async (symbol) => ({ [symbol]: await getLatestRate(symbol) }))).then(
    (detailsCollection) => detailsCollection.reduce((acc, rateDetail) => ({ ...acc, ...rateDetail }), {})
  );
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
