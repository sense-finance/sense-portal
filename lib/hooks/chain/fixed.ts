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
        const [{ targetBalance, ptBalance }, totalSupply] = await Promise.all([
          chainApi.getPoolLiquidity(series, series.pool),
          chainApi.getTotalSupply(series.pool.address),
        ]);
        const impliedRate = await chainApi.calculateImpliedRate(
          series.pool,
          ptBalance,
          targetBalance,
          totalSupply
        );
        return {
          series,
          impliedRate,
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
