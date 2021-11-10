import useSWR from "swr";
import { useEffect } from "react";
import { stringifyUrl } from "query-string";
import BigNumber from "bignumber.js";
import { ethers } from "ethers";

import { chainApi } from "@/lib/api";
import { SeriesInitialized } from "@/types/series";
import Rate from "@/types/rate";
import { Position } from "@/types/token";
import Account from "@/types/account";
import { SWRResponse, URLParam } from "@/types/utils";
import { ethersToBn } from "@/lib/bignumber";
import { SENSE_FIXED_PRECISION } from "@/lib/constants";

const TEN_SECONDS_IN_MS = 10 * 1000;
const ONE_DAY_IN_MS = 60 * 60 * 24 * 1000;
const TICKER_REFRESH_RATE_MS = 1000;

type BalanceTuple = [ethers.BigNumber, ethers.BigNumber];

interface BalanceResponse extends SWRResponse<BalanceTuple> {
  balance?: BigNumber;
  decimals?: BigNumber;
  isPending: boolean;
}

export function useBalance(token: string, user?: string): BalanceResponse {
  const response = useSWR<BalanceTuple>(user ? `${token}/balance/${user}` : null, () =>
    chainApi.getBalance(token, user)
  );

  const [balance, decimals] = response.data ?? [];

  return {
    balance: balance ? ethersToBn(balance) : undefined,
    decimals: decimals ? ethersToBn(decimals) : undefined,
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

interface SwapRateResponse extends SWRResponse<ethers.BigNumber> {
  swapRate: BigNumber | undefined;
  isPending: boolean;
}

export function useSwapRate({ target, asset, series, utcDate, enabled }: SwapRateParams): SwapRateResponse {
  const response = useSWR<ethers.BigNumber>(
    enabled ? `${target}/to/${asset}/ending/${utcDate}` : null,
    () => chainApi.getSwapRate(series, `${target}`, "zero"),
    { refreshInterval: TEN_SECONDS_IN_MS }
  );

  return {
    // TODO: double-check that this is always the correct precision to use
    swapRate: response.data ? ethersToBn(response.data, SENSE_FIXED_PRECISION) : undefined,
    isPending: !response.error && !response.data,
    ...response,
  };
}

interface ActiveSeriesResponse extends SWRResponse<SeriesInitialized[]> {
  activeSeries: SeriesInitialized[];
  isPending: boolean;
}

export function useActiveSeries(target?: string): ActiveSeriesResponse {
  const key = target ? `${target}/series` : `series`;
  const response = useSWR<SeriesInitialized[]>(key, () => chainApi.getSeries(target?.toString()), {
    refreshInterval: ONE_DAY_IN_MS,
  });

  return {
    activeSeries: response.data ?? [],
    isPending: !response.error && !response.data,
    ...response,
  };
}

interface RateRequestResponse extends SWRResponse<Rate> {
  rate?: Rate;
  isPending: boolean;
}

export function useRate(target: URLParam, network: string): RateRequestResponse {
  const response = useSWR<Rate>(
    target
      ? stringifyUrl({
          url: `/api/v0.1/rates/${target}/latest`,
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

interface PositionsResponse extends SWRResponse<Position[]> {
  positions: Position[];
  isPending: boolean;
}

export function usePositions(account?: Account, target?: string): PositionsResponse {
  const key = target ? `${target}/series/positions` : `series/positions`;
  const { activeSeries: series, isPending } = useActiveSeries(target);
  const response = useSWR<Position[]>(key, async () => {
    if (!account) return [];
    const pos: Position[][] = await Promise.all(
      series.map((series) => chainApi.getPositions(account, series))
    );
    return pos.flat();
  });

  useEffect(() => {
    if (isPending) return;
    response.revalidate();
  }, [account, isPending]);

  return {
    positions: response.data ?? [],
    isPending: !response.error && !response.data,
    ...response,
  };
}
