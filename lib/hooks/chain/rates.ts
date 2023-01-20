import useSWR from "swr";

import { dayjs } from "@/lib/dayjs";
import { yieldApi } from "@/lib/api";
import { Timeseries } from "@/types/models";
import { TICKER_REFRESH_RATE_MS } from "@/lib/constants";
import globalLog from "@/lib/logger";
import { YieldData } from "@/lib/api/yield";

const log = globalLog.getLogger("hooks/chain/rates.ts");

export function useTimeseries(ticker: string | undefined, from: dayjs.Dayjs, to: dayjs.Dayjs) {
  const response = useSWR<Timeseries | undefined>(
    ticker ? `/timeseries/${ticker}/${from.toISOString()}/${to.toISOString()}` : null,
    async () => {
      const timeseries = await yieldApi.getTimeseries(ticker as string, from, to);
      if (timeseries.length === 0) {
        log.warn(
          `Unable to find rates for ticker ${ticker} fetching the time period from ${from.toISOString()} to ${to.toISOString()}`
        );
        throw new Error(`Unable to find rates for ticker ${ticker}`);
      }
      return timeseries;
    }
  );

  return {
    timeseries: response.data,
    ...response,
  };
}

export function useRate(target: string) {
  const response = useSWR<YieldData | null>(
    `/api/v0.1/rates/${target}/latest`,
    () => yieldApi.getLatestRate(target),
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
