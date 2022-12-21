import dayjs from "dayjs";
import BigNumber from "bignumber.js";

import { POSITIONS_QUERY, SERIES_QUERY, SERIES_TARGET_QUERY, POOL_QUERY, ADAPTERS_QUERY } from "./queries";
import { Positions, Pool, AdapterMeta } from "./types";
import * as Model from "@/types/models";
import { SupportedNetworks } from "@/lib/constants";
import {
  toAdapterMeta,
  toAutoRoller,
  toAutoRollerPosition,
  toPool,
  toPosition,
  toPTPosition,
  toSeries,
  toYTPosition,
} from "./mappings";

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

export async function getActiveSeries(
  network: SupportedNetworks,
  targetName?: string
): Promise<(Model.SeriesInitialized & { pool: Model.Pool })[]> {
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
        return res.data.series.map((s) => ({
          ...toSeries(s),
          pool: toPool(s.pool),
        }));
      }
    });
}

export async function getPools(
  network: SupportedNetworks
): Promise<(Model.Pool & { autoRoller?: Model.AutoRoller; series: Model.SeriesInitialized })[]> {
  return fetch(getApiEndpoint(network), {
    method: "post",
    body: JSON.stringify({ query: POOL_QUERY, variables: {} }),
  })
    .then((res) => res.json())
    .then((res) => {
      if (res.errors) {
        throw new Error("Failed to fetch pools");
      } else {
        return res.data.pools.map((p: Pool) => ({
          ...toPool(p),
          series: toSeries(p.series),
        }));
      }
    });
}

export async function getPoolsById(
  network: SupportedNetworks,
  ids: string[]
): Promise<(Model.Pool & { series: Model.SeriesInitialized })[]> {
  return fetch(getApiEndpoint(network), {
    method: "post",
    body: JSON.stringify({ query: POOL_QUERY, variables: { poolIds: ids } }),
  })
    .then((res) => res.json())
    .then((res) => {
      if (res.errors) {
        throw new Error(`Failed to fetch pools with ids: ${ids.join(",")}`);
      } else {
        return res.data.pools.map((p) => ({ ...toPool(p), series: toSeries(p.series) }));
      }
    });
}

interface Position {
  series: {
    targetName: string;
    maturity: number;
  };
}

function autoRollerPositionToPosition(position: any): Position {
  return {
    ...position,
    series: {
      ...position.autoRoller.pool.series,
      pool: position.autoRoller.pool,
    },
  };
}

function positionFilter(targetName?: string, maturity?: number): (position: Position) => boolean {
  return (position: Position) =>
    (!targetName || position.series.targetName == targetName) &&
    (!maturity || position.series.maturity == maturity);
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
        const filterFn = positionFilter(targetName, maturity);
        return {
          ytpositions: res.data.ytpositions.filter(filterFn).map(toYTPosition),
          ptpositions: res.data.ptpositions.filter(filterFn).map(toPTPosition),
          lpsharePositions: res.data.lpsharePositions.filter(filterFn).map(toPosition),
          autoRollerPositions: res.data.autoRollerPositions
            .filter(filterFn)
            .map(toAutoRollerPosition)
            .map(autoRollerPositionToPosition),
        };
      }
    });
}

export async function getAdapters(network: SupportedNetworks): Promise<Model.AdapterMeta[]> {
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
          ...toAdapterMeta(a),
          autoRollers: a.autoRollers.map(toAutoRoller),
        }));
      }
    });
}
