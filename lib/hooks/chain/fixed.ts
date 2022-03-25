import useSWR from "swr";
import BigNumber from "bignumber.js";

import { chainApi } from "@/lib/api";
import { SeriesWithPool, FixedRate } from "@/types/models";
import { useActiveSeries } from "./series";
import globalLog from "@/lib/logger";

const log = globalLog.getLogger("hooks/chain/fixed.ts");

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
