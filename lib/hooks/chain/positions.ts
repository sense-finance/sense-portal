import useSWR, { SWRResponse } from "swr";

import { chainApi } from "@/lib/api";
import { Position } from "@/types/models";
import globalLog from "@/lib/logger";
import dayjs from "dayjs";

const log = globalLog.getLogger("hooks/chain/positions.ts");

export function usePositions(
  address?: string,
  targetName?: string,
  maturity?: dayjs.Dayjs
): SWRResponse<Position[]> & { positions?: Position[] } {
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
