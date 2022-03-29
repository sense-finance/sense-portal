import useSWR from "swr";
import { useMemo } from "react";
import BigNumber from "bignumber.js";

import { chainApi } from "@/lib/api";
import { SeriesInitialized, SeriesWithPool } from "@/types/models";
import { ONE_DAY_MS, TEN_SECONDS_MS } from "@/lib/constants";
import { useWalletBalances } from "./wallet";
import globalLog from "@/lib/logger";

const log = globalLog.getLogger("hooks/chain/series.ts");

export function useActiveSeries(targetName?: string) {
  const key = targetName ? `${targetName}/series` : `series`;
  const response = useSWR<SeriesWithPool[]>(key, () => chainApi.getActiveSeries(targetName), {
    refreshInterval: ONE_DAY_MS,
    revalidateOnFocus: false,
  });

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
      return chainApi.getScale(series);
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
            name: series.targetName,
            value: series.targetName,
            address: series.target,
            balance: balances?.[series.target].balance,
            decimals: balances?.[series.target].decimals,
          },
          {
            name: series.underlyingName,
            value: series.underlyingName,
            address: series.underlying,
            balance: balances?.[series.underlying].balance,
            decimals: balances?.[series.underlying].decimals,
          },
        ]
      : [];
  }, [series, JSON.stringify(balances)]);

  return {
    tokens,
    mutate: mutateBalances,
  };
}
