import useSWR from "swr";
import { useMemo } from "react";
import BigNumber from "bignumber.js";

import { chainApi } from "@/lib/api";
import { SeriesInitialized, SeriesWithPool } from "@/types/models";
import { ONE_DAY_MS, TEN_SECONDS_MS } from "@/lib/constants";
import globalLog from "@/lib/logger";
import { ApiResponse } from "./types";
import { useWalletBalances } from "./wallet";
import { formatTargetSymbol } from "@/lib/utils";

const log = globalLog.getLogger("hooks/chain/series.ts");

const ACTIVE_SERIES_DEFAULT_OPTS = { withApy: false };

export type ActiveSeriesResponse = (SeriesWithPool & { impliedRate?: BigNumber })[];

export function useActiveSeries(
  targetName?: string,
  _opts?: { withApy: boolean }
): ApiResponse<ActiveSeriesResponse, "series"> {
  const opts = { ...ACTIVE_SERIES_DEFAULT_OPTS, ..._opts };
  const optKeys = `withApy=${opts.withApy}`;
  const key = targetName ? `${targetName}/series?${optKeys}` : `series?${optKeys}`;
  const response = useSWR(
    key,
    async () => {
      let series = await chainApi.getActiveSeries(targetName);
      if (opts.withApy) {
        series = await Promise.all(
          series.map(async (series) => {
            const totalSupply = await chainApi.getTotalSupply(series.pool.address);
            const impliedRate = await chainApi.calculateImpliedRate(
              series.pool,
              series.pool.pTBalance,
              series.pool.targetBalance,
              totalSupply
            );
            return { ...series, impliedRate };
          })
        );
      }
      return series;
    },
    {
      refreshInterval: ONE_DAY_MS,
      revalidateOnFocus: false,
    }
  );

  if (response.error) log.error(response.error);

  return {
    series: response.data,
    ...response,
  };
}

export function useSenseSupported() {
  const response = useActiveSeries();
  const _targets = useMemo(() => (response.series ?? []).map((s) => s.targetName), [response.series]);
  const supportedTargets = useMemo(() => new Set(_targets), [_targets]);

  return {
    supportedTargets,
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
      return chainApi.getScale(series.adapter);
    },
    { refreshInterval: TEN_SECONDS_MS }
  );

  return {
    scale: response.data,
    ...response,
  };
}

export function useValidTokenTender(series?: SeriesInitialized, accountAddress?: string) {
  const { balances, mutate: mutateBalances } = useWalletBalances(
    series ? [series.target, series.underlying] : [],
    accountAddress
  );
  const tokens = useMemo(() => {
    return series
      ? [
          {
            name: formatTargetSymbol(series.targetName),
            symbol: formatTargetSymbol(series.targetName),
            value: series.targetName,
            address: series.target,
            balance: balances?.[series.target].balance,
            decimals: balances?.[series.target].decimals,
          },
          {
            name: series.underlyingName,
            symbol: series.underlyingName,
            value: series.underlyingName,
            address: series.underlying,
            balance: balances?.[series.underlying].balance,
            decimals: balances?.[series.underlying].decimals,
          },
        ]
      : [];
  }, [series, balances]);

  return {
    tokens,
    mutate: mutateBalances,
  };
}
