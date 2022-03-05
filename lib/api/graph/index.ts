import dayjs from "dayjs";
import BigNumber from "bignumber.js";

import { POSITIONS_QUERY, SERIES_QUERY, SERIES_TARGET_QUERY, POOL_QUERY } from "./queries";
import { Positions, Series, Pool } from "./types";

const GRAPH_API_PROD = "https://api.thegraph.com/subgraphs/name/sense-finance/sense-v1";
const GRAPH_API_STAGING = "https://api.thegraph.com/subgraphs/name/sense-finance/sense-staging";

const API_ENDPOINT = GRAPH_API_STAGING;

export * from "./types";

export async function getActiveSeries(
  targetName?: string
): Promise<(Series & { maturity: dayjs.Dayjs; issuanceFee: BigNumber; pool: Pool })[]> {
  const maturity = dayjs().unix();
  return fetch(API_ENDPOINT, {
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
          ...s,
          maturity: dayjs.unix(s.maturity),
          issuanceFee: new BigNumber(s.issuanceFee),
          scaleAtMaturity: new BigNumber(s.mscale),
        }));
      }
    });
}

export async function getPools(): Promise<Pool[]> {
  return fetch(API_ENDPOINT, { method: "post", body: JSON.stringify({ query: POOL_QUERY, variables: {} }) })
    .then((res) => res.json())
    .then((res) => {
      if (res.errors) {
        throw new Error("Failed to fetch pools");
      } else {
        return res.data.pools;
      }
    });
}

export async function getPoolsById(ids: string[]): Promise<Pool[]> {
  return fetch(API_ENDPOINT, {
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

export async function getPositions(accountAddr: string, targetName?: string): Promise<Positions> {
  return fetch(API_ENDPOINT, {
    method: "post",
    body: JSON.stringify({ query: POSITIONS_QUERY, variables: { owner: accountAddr } }),
  })
    .then((res) => res.json())
    .then((res) => {
      if (res.errors) {
        throw new Error("Failed to fetch positions");
      } else {
        // TODO: filter on the backend instead
        if (!targetName) return res.data;
        return {
          claimPositions: res.data.claimPositions.filter((p) => p.series.targetName == targetName),
          zeroPositions: res.data.zeroPositions.filter((p) => p.series.targetName == targetName),
          lpsharePositions: res.data.lpsharePositions.filter((p) => p.series.targetName == targetName),
        };
      }
    });
}
