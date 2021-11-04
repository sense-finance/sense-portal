import useSWR from "swr";
import { stringifyUrl } from "query-string";
import { useRouter } from "next/router";

import { chainApi } from "@/lib/api";
import { SeriesInitialized } from "@/types/series";
import Rate from "@/types/rate";

type BalanceResult = {
  balance: string | undefined;
  isPending: boolean;
  isError: boolean;
};

export function useBalance(symbol: string, user?: string): BalanceResult {
  const { data, error } = useSWR(user ? `${symbol}/balance/${user}` : null, () =>
    chainApi.getBalance(symbol, user)
  );

  return {
    balance: data,
    isPending: !error && !data,
    isError: error,
  };
}

type ActiveSeriesResult = {
  activeSeries: SeriesInitialized[];
  isPending: boolean;
  isError: boolean;
};

const oneDayInMilliseconds = 60 * 60 * 24 * 1000;
export function useActiveSeries(target: string): ActiveSeriesResult {
  const { data, error } = useSWR<SeriesInitialized[]>(`${target}/series`, () => chainApi.getSeries(target), {
    refreshInterval: oneDayInMilliseconds,
  });

  return {
    activeSeries: data ?? [],
    isPending: !error && !data,
    isError: error,
  };
}

type RateRequestResult = {
  rate?: Rate;
  isFetchingRate: boolean;
  isError: boolean;
};

export function useRate(): RateRequestResult {
  const router = useRouter();
  const ticker = router.query.ticker;
  const network = router.query?.network ?? "eth-mainnet";

  const { data, error } = useSWR<Rate>(
    ticker
      ? stringifyUrl({
          url: `/api/v0.1/rates/${ticker}/latest`,
          query: { network },
        })
      : null,
    { refreshInterval: 1000 }
  );

  return {
    rate: data,
    isFetchingRate: !error && !data,
    isError: error,
  };
}
