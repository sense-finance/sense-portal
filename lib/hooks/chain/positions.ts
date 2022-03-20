import useSWR from "swr";
import BigNumber from "bignumber.js";

import { chainApi } from "@/lib/api";
import { Account, Position, SeriesInitialized } from "@/types/models";
import globalLog from "@/lib/logger";

const log = globalLog.getLogger("hooks/chain/positions.ts");

export function usePositions(account?: Account, targetName?: string) {
  const key = account ? `${account.address}/positions/${targetName}` : null;

  const response = useSWR<Position[]>(
    key,
    async () => {
      if (!account) return [];
      return chainApi.getAllPositions(account, targetName);
    },
    { revalidateOnFocus: false }
  );

  if (response.error) log.error(response.error);

  return {
    positions: response.data,
    ...response,
  };
}

export function usePTCostBasis(series?: SeriesInitialized, account?: Account) {
  const response = useSWR<[BigNumber, BigNumber, BigNumber]>(
    account && series ? `/pt-cost-basis/${account.address}/${series.adapter}/${series.maturity}` : null,
    () => {
      if (!account || !series) return [new BigNumber(0), new BigNumber(0), new BigNumber(0)];

      return chainApi.getPTCostBasis(series, account);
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
