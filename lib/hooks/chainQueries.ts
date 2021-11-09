import useSWR from "swr";
import { stringifyUrl } from "query-string";
import { useRouter } from "next/router";
import { ethers } from "ethers";

import { chainApi } from "@/lib/api";
import { SeriesInitialized } from "@/types/series";
import Rate from "@/types/rate";
import { SupportedNetworks } from "@/lib/constants";
import { SWRResponse, URLParam } from "@/types/utils";

const ONE_DAY_IN_MS = 60 * 60 * 24 * 1000;
const TICKER_REFRESH_RATE_MS = 1000;

type BalanceTuple = [ethers.BigNumber, ethers.BigNumber];

type BalanceResult = {
  balance: ethers.BigNumber | undefined;
  decimals: ethers.BigNumber | undefined;
} & SWRResponse<BalanceTuple>;

export function useBalance(token: URLParam, user?: string): BalanceResult {
  const response = useSWR<BalanceTuple>(
    user ? `${token}/balance/${user}` : null,
    token && !Array.isArray(token) ? () => chainApi.getBalance(token, user) : null
  );

  const balance = response.data?.[0];
  const decimals = response.data?.[1];

  return {
    balance,
    decimals,
    isPending: !response.error && !response.data,
    ...response,
  };
}

type ActiveSeriesResult = {
  activeSeries: SeriesInitialized[];
} & SWRResponse<SeriesInitialized[]>;

export function useActiveSeries(target: string): ActiveSeriesResult {
  const response = useSWR<SeriesInitialized[]>(`${target}/series`, () => chainApi.getSeries(target), {
    refreshInterval: ONE_DAY_IN_MS,
  });

  return {
    activeSeries: response.data ?? [],
    isPending: !response.error && !response.data,
    ...response,
  };
}

type RateRequestResult = {
  rate?: Rate;
} & SWRResponse<Rate>;

export function useRate(): RateRequestResult {
  const router = useRouter();
  const ticker = router.query.ticker;
  const network = router.query?.network ?? SupportedNetworks.ETH_MAINNET;

  const response = useSWR<Rate>(
    ticker
      ? stringifyUrl({
          url: `/api/v0.1/rates/${ticker}/latest`,
          query: { network },
        })
      : null,
    { refreshInterval: TICKER_REFRESH_RATE_MS }
  );

  return {
    rate: response.data,
    isPending: !response.error && !response.data,
    ...response,
  };
}
