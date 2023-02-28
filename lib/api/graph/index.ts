import dayjs from "dayjs";

import {
  POSITIONS_QUERY,
  SERIES_QUERY,
  SERIES_TARGET_QUERY,
  POOL_QUERY,
  ADAPTERS_QUERY,
  CURRENT_BLOCK_QUERY,
} from "./queries";
import { Portfolio, Pool, RawPosition, RawRLVPosition } from "./types";
import * as Model from "@/types/models";
import { SupportedNetworks, TEN_SECONDS_MS } from "@/lib/constants";
import {
  toAdapterMeta,
  toRLV,
  toRLVPosition,
  toPool,
  toPosition,
  toPTPosition,
  toSeries,
  toYTPosition,
} from "./mappings";
import BigNumber from "bignumber.js";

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
        throw new Error(
          "getActiveSeries: Failed to fetch pools with errors:" +
            res.errors.map((e: { message: string }) => e.message)
        );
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
): Promise<(Model.Pool & { rlv?: Model.RLV; series: Model.SeriesInitialized })[]> {
  return fetch(getApiEndpoint(network), {
    method: "post",
    body: JSON.stringify({ query: POOL_QUERY, variables: {} }),
  })
    .then((res) => res.json())
    .then((res) => {
      if (res.errors) {
        throw new Error(
          "getPools: Failed to fetch pools with errors:" +
            res.errors.map((e: { message: string }) => e.message)
        );
      } else {
        return res.data.pools.map((p: Pool) => ({
          ...toPool(p),
          series: toSeries(p.series),
          rlv: p.rlv ? toRLV(p.rlv) : undefined,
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
        throw new Error(`getPoolsById: Failed to fetch pools with ids: ${ids.join(",")}`);
      } else {
        return res.data.pools.map((p) => ({ ...toPool(p), series: toSeries(p.series) }));
      }
    });
}

function positionFilter(
  targetName?: string,
  maturity?: number
): (position: RawPosition | RawRLVPosition) => boolean {
  return (position: RawPosition | RawRLVPosition) => {
    const series = "series" in position ? position.series : position.rlv.pool.series;
    return (!targetName || series.targetName == targetName) && (!maturity || series.maturity == maturity);
  };
}

export async function getPortfolio(
  network: SupportedNetworks,
  accountAddr: string,
  targetName?: string,
  maturity?: number
): Promise<Portfolio> {
  return fetch(getApiEndpoint(network), {
    method: "post",
    body: JSON.stringify({ query: POSITIONS_QUERY, variables: { owner: accountAddr } }),
  })
    .then((res) => res.json())
    .then((res) => {
      if (res.errors) {
        throw new Error(
          `getPortfolio: Failed to fetch positions:` + res.errors.map((e: { message: string }) => e.message)
        );
      } else {
        // TODO: filter on the backend instead
        const filterFn = positionFilter(targetName, maturity);
        return {
          ytpositions: res.data.ytpositions.filter(filterFn).map(toYTPosition),
          ptpositions: res.data.ptpositions.filter(filterFn).map(toPTPosition),
          lpsharePositions: res.data.lpsharePositions.filter(filterFn).map(toPosition),
          rlvPositions: res.data.rlvPositions
            .filter((p) => filterFn({ ...p, series: p.rlv.pool.series }))
            .map(toRLVPosition),
          activeSeries: res.data.activeSeries.map((s) => ({
            ...toSeries(s),
            reward: new BigNumber(s.reward),
            adapterMeta: { ...s.adapterMeta, stakeSize: new BigNumber(s.adapterMeta.stakeSize) },
          })),
          settledSeries: res.data.settledSeries.map((s) => ({
            ...toSeries(s),
            reward: new BigNumber(s.reward),
            adapterMeta: { ...s.adapterMeta, stakeSize: new BigNumber(s.adapterMeta.stakeSize) },
          })),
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
        throw new Error(
          "getAdapters: Failed to fetch adapters:" + res.errors.map((e: { message: string }) => e.message)
        );
      } else {
        return res.data.adapterMetas.map(toAdapterMeta);
      }
    });
}

async function getBlockNumber(network: SupportedNetworks): Promise<number> {
  return fetch(getApiEndpoint(network), {
    method: "post",
    body: JSON.stringify({ query: CURRENT_BLOCK_QUERY }),
  })
    .then((res) => res.json())
    .then((res) => {
      if (res.errors) {
        throw new Error(
          "getBlockNumber: Failed to fetch block:" + res.errors.map((e: { message: string }) => e.message)
        );
      } else {
        return parseInt(res.data._meta.block.number);
      }
    });
}

let currentBlock = 0;
export async function pollUntilBlock(network: SupportedNetworks, block: number): Promise<null> {
  return new Promise(async (resolve, reject) => {
    function poll() {
      setTimeout(async () => {
        currentBlock = await getBlockNumber(network);
        if (currentBlock < block) {
          poll();
        } else {
          resolve(null);
        }
      }, TEN_SECONDS_MS);
    }

    if (block < currentBlock) {
      resolve(null);
    } else {
      try {
        currentBlock = await getBlockNumber(network);
        poll();
      } catch (e) {
        reject(e);
      }
    }
  });
}
