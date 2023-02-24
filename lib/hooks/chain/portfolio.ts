import useSWR, { SWRResponse } from "swr";

import { chainApi } from "@/lib/api";
import { Portfolio } from "@/types/models";
import globalLog from "@/lib/logger";
import dayjs from "dayjs";

const log = globalLog.getLogger("hooks/chain/portfolio.ts");

export function usePortfolio(
  address?: string,
  targetName?: string,
  maturity?: dayjs.Dayjs
): SWRResponse<Portfolio | undefined> & { portfolio?: Portfolio } {
  const key = address
    ? `${address}/positions/${targetName ? targetName : ""}${maturity ? `/${maturity.unix()}` : ""}`
    : null;

  const response = useSWR<Portfolio | undefined>(
    key,
    async () => {
      if (!address) return undefined;
      return chainApi.getPortfolio(address, targetName, maturity);
    },
    { revalidateOnFocus: false }
  );

  if (response.error) log.error(response.error);

  return {
    portfolio: response.data,
    ...response,
  };
}
