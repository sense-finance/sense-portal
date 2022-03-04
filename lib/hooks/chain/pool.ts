import useSWR from "swr";
import BigNumber from "bignumber.js";

import { chainApi } from "@/lib/api";
import { SeriesWithPool } from "@/types/models";
import { TEN_SECONDS_MS, ONE_DAY_MS } from "@/lib/constants";
import globalLog from "@/lib/logger";

const log = globalLog.getLogger("hooks/chain/pool.ts");

export function usePools() {
  const response = useSWR(`pools`, chainApi.getPools, { refreshInterval: ONE_DAY_MS });

  return {
    pools: response.data,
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

export function useZeroPrice({ series, direction }: SpotPriceParams) {
  const response = useSWR<BigNumber>(
    series ? `/price/zero/series/${series.adapter}/${series.maturity.unix()}/${direction}` : null,
    () => {
      if (!series) return new BigNumber(0);
      return direction === SwapDirection.FromTarget
        ? chainApi.getZeroPerTarget(series)
        : chainApi.getTargetPerZero(series);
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

export function useClaimPrice({ series, direction }: SpotPriceParams) {
  const response = useSWR<BigNumber>(
    series ? `/price/claim/series/${series.adapter}/${series.maturity.unix()}/${direction}` : null,
    () => {
      if (!series) return new BigNumber(0);
      return direction === SwapDirection.FromTarget
        ? chainApi.getClaimPerTarget(series)
        : chainApi.getTargetPerClaim(series);
    },
    { refreshInterval: TEN_SECONDS_MS }
  );
  if (response.error) log.error(response.error);

  return {
    price: response.data,
    ...response,
  };
}
