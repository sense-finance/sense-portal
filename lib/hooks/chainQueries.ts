import useSWR from "swr";
import { useMemo } from "react";
import BigNumber from "bignumber.js";

import { dayjs } from "@/lib/dayjs";
import { chainApi, backendApi } from "@/lib/api";
import { SupportedResolutions } from "@/lib/constants";
import {
  Account,
  Position,
  Rate,
  SeriesInitialized,
  SeriesWithPool,
  FixedRate,
  Timeseries,
} from "@/types/models";
import { findAddress } from "@/lib/contracts";
import { TEN_SECONDS_MS, ONE_DAY_MS, TICKER_REFRESH_RATE_MS, FIVE_SECONDS_MS } from "@/lib/constants";
import globalLog from "@/lib/logger";
import { getNetwork } from "@/lib/network";

const log = globalLog.getLogger("chainQueries.ts");

export function useWalletBalances(tokens: string[], user?: string) {
  const response = useSWR(
    user ? `${user}/balance/${tokens.join(",")}` : null,
    () => chainApi.getWalletBalance(tokens, user),
    { refreshInterval: TEN_SECONDS_MS }
  );

  if (response.error) log.error(response.error);

  return {
    balances: response.data,
    ...response,
  };
}

type BalanceTuple = [BigNumber, BigNumber];

export function useBalanceByName(tokenName?: string, user?: Account) {
  const response = useSWR<BalanceTuple>(
    user && tokenName ? `${user}/balance/${tokenName}` : null,
    async () => {
      if (!tokenName) return [new BigNumber(0), new BigNumber(0)] as BalanceTuple;

      const tokenAddress = await findAddress(tokenName, getNetwork());
      return chainApi.getBalance(tokenAddress, user?.address);
    }
  );

  if (response.error) log.error(response.error);

  const [balance, decimals] = response.data ?? [];

  return {
    balance,
    decimals,
    ...response,
  };
}

export function useBalance(tokenAddress?: string, user?: Account) {
  const response = useSWR<BalanceTuple>(
    user && tokenAddress ? `${user}/balance/${tokenAddress}` : null,
    async () => {
      if (!tokenAddress) return [new BigNumber(0), new BigNumber(1)];
      return chainApi.getBalance(tokenAddress, user?.address);
    }
  );

  if (response.error) log.error(response.error);

  const [balance, decimals] = response.data ?? [];

  return {
    balance,
    decimals,
    ...response,
  };
}

export function useTotalSupply(tokenAddress: string) {
  const response = useSWR<BigNumber>(tokenAddress, async () => chainApi.getTotalSupply(tokenAddress));

  if (response.error) log.error(response.error);

  return {
    totalSupply: response.data,
    ...response,
  };
}

export function useAllowance(tokenAddress?: string, user?: Account) {
  const response = useSWR<[BigNumber, BigNumber]>(
    user && tokenAddress ? `${tokenAddress}/allowance/${user?.address}` : null,
    async () => chainApi.getAllowance(user?.address ?? "", tokenAddress ?? ""),
    { refreshInterval: (data) => (data?.[0].isZero() ? FIVE_SECONDS_MS : 0) }
  );

  if (response.error) log.error(response.error);

  const [allowance, decimals] = response.data || [];

  return {
    allowance,
    decimals,
    ...response,
  };
}

export function useAllowanceByName(tokenName: string, user?: Account) {
  const response = useSWR<[BigNumber, BigNumber]>(
    user ? `${tokenName}/allowance/${user?.address}` : null,
    async () => {
      const tokenAddress = await findAddress(tokenName, getNetwork());
      return chainApi.getAllowance(user?.address || "", tokenAddress);
    }
  );

  if (response.error) log.error(response.error);

  const [allowance, decimals] = response.data || [];

  return {
    allowance,
    decimals,
    ...response,
  };
}

export enum SwapDirection {
  FromTarget,
  ToTarget,
}

type SpotPriceParams = {
  series: SeriesWithPool | undefined;
  direction: SwapDirection;
};

export function usePTPrice({ series, direction }: SpotPriceParams) {
  const response = useSWR<BigNumber | null>(
    series ? `/price/pt/series/${series.adapter}/${series.maturity.unix()}/${direction}` : null,
    () => {
      if (!series) return new BigNumber(0);
      return direction === SwapDirection.FromTarget
        ? chainApi.getPTPerTarget(series)
        : chainApi.getTargetPerPT(series);
    },
    { refreshInterval: TEN_SECONDS_MS }
  );
  const price = response.data;
  if (response.error) log.error(response.error);

  return {
    price,
    ...response,
  };
}

export function useYTPrice({ series, direction }: SpotPriceParams) {
  const response = useSWR<BigNumber | null>(
    series ? `/price/yt/series/${series.adapter}/${series.maturity.unix()}/${direction}` : null,
    () => {
      if (!series) return new BigNumber(0);
      return direction === SwapDirection.FromTarget
        ? chainApi.getYTPerTarget(series)
        : chainApi.getTargetPerYT(series);
    },
    { refreshInterval: TEN_SECONDS_MS }
  );
  if (response.error) log.error(response.error);

  return {
    price: response.data,
    ...response,
  };
}

export function useActiveSeries(targetName?: string) {
  const key = targetName ? `${targetName}/series` : `series`;
  const response = useSWR<SeriesWithPool[]>(key, () => chainApi.getActiveSeries(targetName), {
    refreshInterval: ONE_DAY_MS,
  });

  if (response.error) log.error(response.error);

  return {
    series: response.data,
    ...response,
  };
}

export function useSenseSupported() {
  const response = useActiveSeries();
  const _targets = (response.series ?? []).map((s) => s.targetName);
  const supportedTargets = useMemo(() => new Set(_targets), [JSON.stringify(_targets)]);

  return {
    supportedTargets,
    ...response,
  };
}

export function useRate(target: string) {
  const response = useSWR<Rate>(`/api/v0.1/rates/${target}/latest`, () => backendApi.getLatestRate(target), {
    refreshInterval: TICKER_REFRESH_RATE_MS,
  });

  if (response.error) log.error(response.error);

  return {
    rate: response.data,
    ...response,
  };
}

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

  if (response.error) log.error(response.error);

  return {
    timeseries: response.data,
    ...response,
  };
}

export function usePositions(account?: Account, targetName?: string) {
  const key = account ? `${account.address}/positions/${targetName}` : null;

  const response = useSWR<Position[]>(key, async () => {
    if (!account) return [];
    return chainApi.getAllPositions(account, targetName);
  });

  if (response.error) log.error(response.error);

  return {
    positions: response.data,
    ...response,
  };
}

export function usePools() {
  const response = useSWR(`pools`, chainApi.getPools, { refreshInterval: ONE_DAY_MS });

  if (response.error) log.error(response.error);

  return {
    pools: response.data,
    ...response,
  };
}

export function useIsSeriesSettled(series: SeriesInitialized) {
  const response = useSWR<BigNumber>(
    series ? `/series/${series.adapter}/${series.maturity}/settledSeries` : null,
    async () => {
      if (!series) return new BigNumber(0);
      return chainApi.getSeriesMScale(series);
    }
  );

  if (response.error) log.error(response.error);

  return {
    isSettled: response.data && !response.data.isZero(),
    scaleAtMaturity: response.data,
    ...response,
  };
}

export function useScale(series?: SeriesInitialized) {
  const response = useSWR<BigNumber>(
    series ? `/series/${series.adapter}/${series.maturity}/scale` : null,
    () => {
      if (!series) return new BigNumber(0);
      return chainApi.getScale(series);
    }
  );

  if (response.error) log.error(response.error);

  return {
    scale: response.data,
    ...response,
  };
}

export function useFixedRates() {
  const { series } = useActiveSeries();

  const shouldFetchRates = series !== undefined;
  const response = useSWR<FixedRate[]>(shouldFetchRates ? "fixed-rates" : null, async () => {
    const rates = await Promise.all(
      (series as SeriesWithPool[]).map(async (series) => {
        const [targetPerPT, scale] = await Promise.all([
          chainApi.getTargetPerPT(series),
          chainApi.getScale(series),
        ]);
        if (!targetPerPT) return undefined;
        return {
          series,
          targetName: series.targetName,
          impliedRate: chainApi.getImpreciseImpliedRate(
            targetPerPT.times(scale),
            new BigNumber(1),
            series.maturity
          ),
        };
      })
    );

    return rates.filter((f): f is FixedRate => !!f);
  });

  if (response.error) log.error(response.error);

  return {
    rates: response.data,
    ...response,
  };
}

export function usePTCostBasis(series?: SeriesInitialized, account?: Account) {
  const response = useSWR<[BigNumber, BigNumber, BigNumber]>(
    account && series ? `/pt-cost-basis/${account.address}/${series.adapter}/${series.maturity}` : null,
    () => {
      if (!account || !series) return [new BigNumber(0), new BigNumber(0), new BigNumber(0)];

      return chainApi.getPTCostBasis(series, account);
    }
  );

  if (response.error) log.error(response.error);

  const [balance, decimals, costBasis] = response.data ?? [];

  return {
    balance,
    decimals,
    costBasis,
    ...response,
  };
}
