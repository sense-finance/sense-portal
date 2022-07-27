import useSWR from "swr";
import BigNumber from "bignumber.js";

import { chainApi } from "@/lib/api";
import { Position, SeriesInitialized } from "@/types/models";
import globalLog from "@/lib/logger";
import dayjs from "dayjs";

const log = globalLog.getLogger("hooks/chain/positions.ts");

export function usePositions(address?: string, targetName?: string, maturity?: dayjs.Dayjs) {
  const key = address
    ? `${address}/positions/${targetName ? targetName : ""}${maturity ? `/${maturity.unix()}` : ""}`
    : null;

  const response = useSWR<Position[]>(
    key,
    async () => {
      if (!address) return [];
      return chainApi.getAllPositions(address, targetName, maturity);
    },
    { revalidateOnFocus: false }
  );

  if (response.error) log.error(response.error);

  return {
    positions: response.data,
    ...response,
  };
}

export function usePTCostBasis(series?: SeriesInitialized, address?: string) {
  const response = useSWR<[BigNumber, BigNumber, BigNumber]>(
    address && series ? `/pt-cost-basis/${address}/${series.adapter}/${series.maturity}` : null,
    () => {
      if (!address || !series) return [new BigNumber(0), new BigNumber(0), new BigNumber(0)];

      return chainApi.getPTCostBasis(series, address);
    }
  );

  if (response.error) log.error(response.error);

  const [balance, decimals, costBasis] = response.data ?? [];

  return {
    balance,
    decimals,
    costBasis,
    ...response,
  };
}
