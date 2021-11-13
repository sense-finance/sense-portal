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
import { getContractByAddressAndAbi } from "@/lib/network";
import { SWRResponse } from "@/types/utils";
import { ethersToBn } from "@/lib/bignumber";
import { getContract } from "@/lib/network";
import { SENSE_FIXED_PRECISION } from "@/lib/constants";

const TEN_SECONDS_IN_MS = 10 * 1000;
const ONE_DAY_IN_MS = 60 * 60 * 24 * 1000;
const TICKER_REFRESH_RATE_MS = 5000;

type BalanceTuple = [ethers.BigNumber, ethers.BigNumber];

interface BalanceResponse extends SWRResponse<BalanceTuple> {
  balance?: BigNumber;
  decimals?: BigNumber;
}

export function useBalance(tokenAddress: string, user?: string): BalanceResponse {
  const response = useSWR<BalanceTuple>(
    user && tokenAddress ? `${tokenAddress}/balance/${user}` : null,
    async () => {
      return chainApi.getBalance(tokenAddress, user);
    }
  );

  const [balance, decimals] = response.data ?? [];

  return {
    balance: balance ? ethersToBn(balance) : undefined,
    decimals: decimals ? ethersToBn(decimals) : undefined,
    isPending: !response.error && !response.data,
    ...response,
  };
}

interface AllowanceResponse extends SWRResponse<[ethers.BigNumber, ethers.BigNumber]> {
  allowance?: BigNumber;
}

export function useAllowance(tokenAddress: string, user?: string): AllowanceResponse {
  const response = useSWR<[ethers.BigNumber, ethers.BigNumber]>(
    tokenAddress && user ? `${tokenAddress}/allowance/${user}` : null,
    async () => {
      const tContract = await getContractByAddressAndAbi(tokenAddress, "Token");
      return await chainApi.getAllowance(user || "", tContract.address);
    }
  );
  const [allowance, _decimals] = response.data || [];

  return {
    allowance: allowance ? ethersToBn(allowance) : undefined,
    isPending: !response.error && !response.data,
    ...response,
  };
}

type SwapRateParams = {
  target: string;
  asset: "claims" | "zeros";
  series: SeriesInitialized;
  utcDate: BigNumber;
  enabled: boolean;
};

interface SwapRateResponse extends SWRResponse<ethers.BigNumber> {
  swapRate: BigNumber | undefined;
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
}

export function useActiveSeries(target?: string): ActiveSeriesResponse {
  const key = target ? `${target}/series` : `series`;
  const response = useSWR<SeriesInitialized[]>(key, () => chainApi.getSeries(target), {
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
}

export function useRate(target: string | undefined): RateRequestResponse {
  const response = useSWR<Rate>(
    target
      ? stringifyUrl({
          url: `/api/v0.1/rates/${target}/latest`,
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
}

export function usePositions(account?: Account, target?: string): PositionsResponse {
  const key = account ? (target ? `${target}/series/positions` : `series/positions`) : null;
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
