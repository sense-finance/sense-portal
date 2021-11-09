import useSWR from "swr";
import { stringifyUrl } from "query-string";
import { useRouter } from "next/router";
import BigNumber from "bignumber.js";
import { ethers } from "ethers";

import { chainApi } from "@/lib/api";
import { SeriesInitialized } from "@/types/series";
import Rate from "@/types/rate";
import { SupportedNetworks } from "@/lib/constants";
import { SWRResponse, URLParam } from "@/types/utils";
import { ethersToBn } from "@/lib/bignumber";

const TEN_SECONDS_IN_MS = 10 * 1000;
const ONE_DAY_IN_MS = 60 * 60 * 24 * 1000;
const TICKER_REFRESH_RATE_MS = 1000;

type BalanceTuple = [ethers.BigNumber, ethers.BigNumber];

type BalanceResponse = {
  balance: BigNumber | undefined;
  decimals: BigNumber | undefined;
} & SWRResponse<BalanceTuple>;

export function useBalance(token: URLParam, user?: string): BalanceResponse {
  const response = useSWR<BalanceTuple>(user ? `${token}/balance/${user}` : null, () =>
    chainApi.getBalance(token, user)
  );

  const balance = response.data?.[0];
  const decimals = response.data?.[1];

  return {
    balance: ethersToBn(balance),
    decimals: ethersToBn(decimals),
    isPending: !response.error && !response.data,
    ...response,
  };
}

type SwapRateParams = {
  target: URLParam;
  asset: "claims" | "zeros";
  series: SeriesInitialized;
  utcDate: BigNumber;
  enabled: boolean;
};

type SwapRateResponse = {
  swapRate: BigNumber | undefined;
} & SWRResponse<ethers.BigNumber>;

export function useSwapRate({ target, asset, series, utcDate, enabled }: SwapRateParams): SwapRateResponse {
  const response = useSWR<ethers.BigNumber>(
    enabled ? `${target}/to/${asset}/ending/${utcDate}` : null,
    () => chainApi.getSwapRate(series, `${target}`, "zero"),
    { refreshInterval: TEN_SECONDS_IN_MS }
  );

  return {
    swapRate: ethersToBn(response.data),
    isPending: !response.error && !response.data,
    ...response,
  };
}

type ActiveSeriesResponse = {
  activeSeries: SeriesInitialized[];
} & SWRResponse<SeriesInitialized[]>;

export function useActiveSeries(target: string): ActiveSeriesResponse {
  const response = useSWR<SeriesInitialized[]>(`${target}/series`, () => chainApi.getSeries(target), {
    refreshInterval: ONE_DAY_IN_MS,
  });

  return {
    activeSeries: response.data ?? [],
    isPending: !response.error && !response.data,
    ...response,
  };
}

type RateRequestResponse = {
  rate?: Rate;
} & SWRResponse<Rate>;

export function useRate(): RateRequestResponse {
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
