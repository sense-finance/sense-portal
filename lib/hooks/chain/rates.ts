import useSWR from "swr";

import { dayjs } from "@/lib/dayjs";
import { backendApi, yieldApi } from "@/lib/api";
import { SupportedResolutions } from "@/lib/constants";
import { Timeseries } from "@/types/models";
import { TICKER_REFRESH_RATE_MS } from "@/lib/constants";
import globalLog from "@/lib/logger";
import { YieldData } from "@/lib/api/yield";

const log = globalLog.getLogger("hooks/chain/rates.ts");

export function useTimeseries(
  ticker: string | undefined,
  from: dayjs.Dayjs,
  to: dayjs.Dayjs,
  resolution: SupportedResolutions
) {
  const response = useSWR<Timeseries | undefined>(
    ticker ? `/timeseries/${ticker}/${from.toISOString()}/${to.toISOString()}` : null,
    () => {
      if (!ticker) return;
      return backendApi.getTimeseries(ticker, from, to, resolution);
    }
  );

  return {
    timeseries: response.data,
    ...response,
  };
}

export function useRate(target?: string) {
  const response = useSWR<YieldData | undefined>(
    `/api/v0.1/rates/${target}/latest`,
    () => {
      if (!target) return;
      return yieldApi.getLatestRate(target);
    },
    {
      refreshInterval: TICKER_REFRESH_RATE_MS,
    }
  );

  if (response.error) log.error(response.error);

  return {
    rate: response.data,
    ...response,
  };
}
