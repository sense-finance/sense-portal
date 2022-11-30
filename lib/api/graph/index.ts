import dayjs from "dayjs";
import BigNumber from "bignumber.js";

import { POSITIONS_QUERY, SERIES_QUERY, SERIES_TARGET_QUERY, POOL_QUERY, ADAPTERS_QUERY } from "./queries";
import { Positions, Series, Pool, AdapterMeta } from "./types";
import { AdapterMeta as AdapterMetaModel } from "@/types/models";
import { SupportedNetworks } from "@/lib/constants";

export const GRAPH_API_MAINNET = "https://api.thegraph.com/subgraphs/name/sense-finance/sense-v1";
export const GRAPH_API_GOERLI = "https://api.thegraph.com/subgraphs/name/sense-finance/sense-staging";

function getApiEndpoint(network: SupportedNetworks) {
  switch (network) {
    case SupportedNetworks.ETH_MAINNET:
      return GRAPH_API_MAINNET;
    case SupportedNetworks.ETH_GOERLI:
      return GRAPH_API_GOERLI;
    case SupportedNetworks.ETH_LOCALHOST:
      return GRAPH_API_MAINNET;
    case SupportedNetworks.ETH_EMERALD:
      return "https://graph.sense.finance/subgraphs/name/sense-finance/sense-v1";
    default:
      return GRAPH_API_GOERLI;
  }
}

export * from "./types";

interface SeriesWithData extends Omit<Series, "maturity" | "issuance" | "issuanceFee"> {
  maturity: dayjs.Dayjs;
  issuance: dayjs.Dayjs;
  issuanceFee: BigNumber;
  pool: Pool;
}

export async function getActiveSeries(
  network: SupportedNetworks,
  targetName?: string
): Promise<SeriesWithData[]> {
  const maturity = dayjs().unix();
  return fetch(getApiEndpoint(network), {
    method: "post",
    body: JSON.stringify({
      query: targetName ? SERIES_TARGET_QUERY : SERIES_QUERY,
      variables: { maturity, targetName },
    }),
  })
    .then((res) => res.json())
    .then((res) => {
      if (res.errors) {
        throw new Error("Failed to fetch series");
      } else {
        return res.data.series.map((s: Series) => ({
          ...s,
          issuance: dayjs.unix(s.issuance),
          maturity: dayjs.unix(s.maturity),
          issuanceFee: new BigNumber(s.issuanceFee),
          scaleAtMaturity: new BigNumber(s.mscale),
        }));
      }
    });
}

export async function getPools(network: SupportedNetworks): Promise<Pool[]> {
  return fetch(getApiEndpoint(network), {
    method: "post",
    body: JSON.stringify({ query: POOL_QUERY, variables: {} }),
  })
    .then((res) => res.json())
    .then((res) => {
      if (res.errors) {
        throw new Error("Failed to fetch pools");
      } else {
        return res.data.pools;
      }
    });
}

export async function getPoolsById(network: SupportedNetworks, ids: string[]): Promise<Pool[]> {
  return fetch(getApiEndpoint(network), {
    method: "post",
    body: JSON.stringify({ query: POOL_QUERY, variables: { poolIds: ids } }),
  })
    .then((res) => res.json())
    .then((res) => {
      if (res.errors) {
        throw new Error(`Failed to fetch pools with ids: ${ids.join(",")}`);
      } else {
        return res.data.pools;
      }
    });
}

export async function getPositions(
  network: SupportedNetworks,
  accountAddr: string,
  targetName?: string,
  maturity?: number
): Promise<Positions> {
  return fetch(getApiEndpoint(network), {
    method: "post",
    body: JSON.stringify({ query: POSITIONS_QUERY, variables: { owner: accountAddr } }),
  })
    .then((res) => res.json())
    .then((res) => {
      if (res.errors) {
        throw new Error(`Failed to fetch positions: ${JSON.stringify(res.errors)}`);
      } else {
        // TODO: filter on the backend instead
        if (!targetName && !maturity) return res.data;
        return {
          ytpositions: res.data.ytpositions.filter(
            (p) =>
              (!targetName || p.series.targetName == targetName) &&
              (!maturity || p.series.maturity == maturity)
          ),
          ptpositions: res.data.ptpositions.filter(
            (p) =>
              (!targetName || p.series.targetName == targetName) &&
              (!maturity || p.series.maturity == maturity)
          ),
          lpsharePositions: res.data.lpsharePositions.filter(
            (p) =>
              (!targetName || p.series.targetName == targetName) &&
              (!maturity || p.series.maturity == maturity)
          ),
        };
      }
    });
}

export async function getAdapters(network: SupportedNetworks): Promise<AdapterMetaModel> {
  return fetch(getApiEndpoint(network), {
    method: "post",
    body: JSON.stringify({ query: ADAPTERS_QUERY }),
  })
    .then((res) => res.json())
    .then((res) => {
      if (res.errors) {
        throw new Error("Failed to fetch adapters");
      } else {
        return res.data.adapterMetas.map((a: AdapterMeta) => ({
          ...a,
          issuanceFee: new BigNumber(a.issuanceFee).times(100),
        }));
      }
    });
}
