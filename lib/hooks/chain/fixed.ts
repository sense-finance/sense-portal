import useSWR from "swr";
import BigNumber from "bignumber.js";

import { chainApi } from "@/lib/api";
import { SeriesWithPool, FixedRate } from "@/types/models";
import { useActiveSeries } from "./series";

export function useFixedRates() {
  const { series } = useActiveSeries();

  const shouldFetchRates = series !== undefined;
  const response = useSWR<FixedRate[]>(shouldFetchRates ? "fixed-rates" : null, () =>
    Promise.all(
      (series as SeriesWithPool[]).map(async (series) => {
        const [targetPerZero, scale] = await Promise.all([
          chainApi.getTargetPerZero(series),
          chainApi.getScale(series),
        ]);
        return {
          series,
          targetName: series.targetName,
          impliedRate: chainApi.getImpreciseImpliedRate(
            targetPerZero.times(scale),
            new BigNumber(1),
            series.maturity
          ),
        };
      })
    )
  );

  return {
    rates: response.data,
    ...response,
  };
}
