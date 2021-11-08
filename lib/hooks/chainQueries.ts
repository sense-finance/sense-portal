import useSWR from "swr";
import { stringifyUrl } from "query-string";
import { useRouter } from "next/router";
import { ethers } from "ethers";

import { chainApi } from "@/lib/api";
import { SeriesInitialized } from "@/types/series";
import Rate from "@/types/rate";
import { SupportedNetworks } from "@/lib/constants";

const ONE_DAY_IN_MS = 60 * 60 * 24 * 1000;
const TICKER_REFRESH_RATE_MS = 1000;

type BalanceResult = {
  balance: ethers.BigNumber | undefined;
  decimals: ethers.BigNumber | undefined;
  isPending: boolean;
  isError: boolean;
};

export function useBalance(token: string, user?: string): BalanceResult {
  const { data, error } = useSWR(user ? `${token}/balance/${user}` : null, () =>
    chainApi.getBalance(token, user)
  );

  const balance = data?.[0];
  const decimals = data?.[1];

  return {
    balance,
    decimals,
    isPending: !error && !data,
    isError: error,
  };
}

type ActiveSeriesResult = {
  activeSeries: SeriesInitialized[];
  isPending: boolean;
  isError: boolean;
};

export function useActiveSeries(target: string): ActiveSeriesResult {
  const { data, error } = useSWR<SeriesInitialized[]>(`${target}/series`, () => chainApi.getSeries(target), {
    refreshInterval: ONE_DAY_IN_MS,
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
  const network = router.query?.network ?? SupportedNetworks.ETH_MAINNET;

  const { data, error } = useSWR<Rate>(
    ticker
      ? stringifyUrl({
          url: `/api/v0.1/rates/${ticker}/latest`,
          query: { network },
        })
      : null,
    { refreshInterval: TICKER_REFRESH_RATE_MS }
  );

  return {
    rate: data,
    isFetchingRate: !error && !data,
    isError: error,
  };
}
