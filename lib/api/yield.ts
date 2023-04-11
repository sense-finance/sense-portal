import { ApyDetails, Timeseries } from "@/types/models";
import { fetchJson } from ".";
import { findAddress, getContractBuilder } from "../contracts";
import { getTargetUnderlying, getTickerMetadata, isNotNullable, targetToTicker } from "../utils";
import { isMorphoToken } from "@/lib/utils";
import { getNetwork } from "../network";
import dayjs from "dayjs";
import globalLog from "@/lib/logger";

const log = globalLog.getLogger("lib/api/yield.ts");

const DEFI_LLAMA_APY_OVERVIEW_ENDPOINT = `https://yields.llama.fi/pools`;
const DEFI_LLAMA_HISTORICAL_APY_ENDPOINT = (poolKey: string): string =>
  `https://yields.llama.fi/chart/${poolKey}`;

const DEFI_LLAMA_LATEST_PRCE_ENDPOINT = "https://coins.llama.fi/prices/current/";

function getLlamaProjectIdBySymbol(symbol: string): string {
  if (isMorphoToken(symbol)) {
    return `morpho-${symbol[1] === "a" ? "aave" : "compound"}`;
  }
  if (symbol === "FRAX") {
    return "angle";
  }
  const meta = getTickerMetadata(symbol);
  if (meta) {
    return meta.project;
  }
  return symbol;
}

// Raw response from the Defi Llama pools API
interface RawLlamaPoolsItem {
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
  pool: string;
}

// Raw response from the Defi Llama chart API
interface RawLlamaChartItem {
  apy: number;
  apyBase: number | null;
  apyReward: number | null;
  timestamp: string;
  tvlUsd: number;
}

interface RatesOverview {
  [symbol: string]: {
    daily: Timeseries;
    latest: number;
    protocol: number;
    underlying: number;
  };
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

function getProtocolBySymbol(protocols: RawLlamaPoolsItem[], symbol: string): RawLlamaPoolsItem | null {
  // We need to optimize here because we can't ask the the DeFi Llama API
  // to filter for us, so this is the bottleneck of this feature.
  for (const protocol of protocols) {
    const isOnEthereum = protocol.chain === "Ethereum";
    const underlying = getTargetUnderlying(targetToTicker(symbol));
    const matchesUnderlying = protocol.symbol.toUpperCase() === underlying?.toUpperCase();
    const isSupportedProject = getLlamaProjectIdBySymbol(symbol) === protocol.project;

    // The only way we can filter IDLE tranches is by pool meta.
    // If the field is not present, we can omit it from the filter.
    const tickerMeta = getTickerMetadata(symbol);
    const poolMeta = tickerMeta?.poolMeta;
    const matchesPoolMeta = !poolMeta || protocol.poolMeta === poolMeta;

    // The only way we can filter Aura projects is by pool.
    const pool = tickerMeta?.poolId;
    const matchesPool = !pool || protocol.pool === pool;

    if ((isOnEthereum && matchesUnderlying && isSupportedProject && matchesPoolMeta) || matchesPool) {
      // Stop if we find a perfect match since we know this is
      // the protocol we care about. Ex: stETH -> Lido, maDAI -> Morpho-Aave.
      return {
        ...protocol,
        project: tickerMeta?.title ?? protocol.project,
        symbol: underlying ?? protocol.symbol,
      };
    }
  }

  return null;
}

let apyOverviewCache: RawLlamaPoolsItem[];
export async function getYieldData(symbol: string): Promise<YieldData | null> {
  if (!apyOverviewCache) {
    try {
      const { data } = await fetchJson(DEFI_LLAMA_APY_OVERVIEW_ENDPOINT);
      apyOverviewCache = data;
    } catch (e) {
      log.error("getYieldData: Failed to fetch apy overview from Defi Llama:", JSON.stringify(e));
    }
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

const historicalApyCache: { [key: string]: RawLlamaChartItem[] } = {};
export async function getTimeseries(
  symbol: string,
  startTime: dayjs.Dayjs,
  endTime: dayjs.Dayjs
): Promise<Timeseries> {
  if (!apyOverviewCache) {
    const { data } = await fetchJson(DEFI_LLAMA_APY_OVERVIEW_ENDPOINT);
    apyOverviewCache = data;
  }

  const yieldData = getProtocolBySymbol(apyOverviewCache, symbol);

  // We couldn't find yield information for this symbol.
  if (!yieldData) return [];

  const { pool: poolId } = yieldData;

  if (!historicalApyCache[symbol]) {
    const { data } = await fetchJson(DEFI_LLAMA_HISTORICAL_APY_ENDPOINT(poolId));
    historicalApyCache[symbol] = data;
  }

  return historicalApyCache[symbol]
    .filter(({ timestamp: isoDate }) => dayjs(isoDate).isAfter(startTime) && dayjs(isoDate).isBefore(endTime))
    .map(({ timestamp: isoDate, apyBase, apy, tvlUsd }) => [isoDate, apyBase ?? apy, tvlUsd]);
}

export async function getRatesOverview(targetSymbols: string[]): Promise<RatesOverview> {
  const overviewArr = await Promise.all(
    targetSymbols.map(async (symbol) => ({
      symbol,
      yieldData: await getYieldData(symbol),
      daily: await getTimeseries(symbol, dayjs().subtract(1, "months"), dayjs()),
    }))
  );

  return overviewArr.reduce((acc, { daily, symbol, yieldData }) => {
    if (!yieldData) return acc;
    const { apyBase, project, underlyingSymbol } = yieldData;
    return {
      ...acc,
      [symbol]: {
        daily,
        latest: apyBase,
        protocol: project,
        underlying: underlyingSymbol,
      },
    };
  }, {});
}

export async function getLatestRate(symbol: string): Promise<YieldData | null> {
  const rateDetails = await getYieldData(symbol);
  return rateDetails;
}

export async function getLatestRates(symbols: string[]): Promise<{ [symbol: string]: YieldData | null }> {
  const ratesResponses = await Promise.allSettled(
    symbols.map(async (symbol) => ({ [symbol]: await getLatestRate(symbol) }))
  );
  const rates = ratesResponses.reduce(
    (acc, rateDetail) => (rateDetail.status === "rejected" ? acc : { ...acc, ...rateDetail.value }),
    {}
  );

  log.debug("getPortfolio: Fetched latest rates");
  return rates;
}

export async function getLatestPrices(tokenAddresses: string[]): Promise<{ [ticker: string]: number }> {
  if (tokenAddresses.length === 0) return {};
  const uniqueTokenAddresses = [...new Set(tokenAddresses)];

  let coins;
  try {
    const response = await fetchJson(
      `${DEFI_LLAMA_LATEST_PRCE_ENDPOINT}${uniqueTokenAddresses.map((t) => `ethereum:${t}`)}`
    );
    coins = response.coins;
  } catch (e) {
    log.error("getLatestPrices: Failed to fetch latest prices from Defi Llama:", JSON.stringify(e));
  }

  const coinsObjs: { symbol: string; price: number }[] = Object.values(coins);
  const prices = coinsObjs.reduce((acc, c) => {
    acc[c.symbol] = c.price;
    return acc;
  }, {});

  log.debug("getPortfolio: Fetched latest prices");
  return prices;
}
