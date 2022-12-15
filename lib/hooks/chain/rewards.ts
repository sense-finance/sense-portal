import BigNumber from "bignumber.js";
import useSWR from "swr";

import globalLog from "@/lib/logger";
import { ONE_HOUR_MS } from "@/lib/constants";
import { chainApi, yieldApi } from "@/lib/api";
import { SeriesInitialized } from "@/types/models";

const log = globalLog.getLogger("useProjectedRewards.tsx");

export function useProjectedRewards(ytAmount: BigNumber | null, series?: SeriesInitialized) {
  const response = useSWR(
    ytAmount && series ? `projected/${series.adapter}-${series.maturity}/${ytAmount}` : null,
    async () => {
      if (!ytAmount || !series) {
        log.error("useProjectedRewards: ytAmount or series is undefined.");
        throw new Error("`ytAmount` or `series` is `undefined`.");
      }

      const yieldData = await yieldApi.getYieldData(series.targetName);
      if (!yieldData?.rewardTokens) {
        log.error(
          `useProjectedRewards: Couldn't find reward tokens for the series ${series.adapter}-${series.maturity}.`
        );
        throw new Error("`ytAmount` or `series` is `undefined`.");
      }

      return yieldData.rewardTokens
        ? chainApi.getProjectedRewards(yieldData?.rewardTokens, ytAmount, series)
        : null;
    },
    { refreshInterval: ONE_HOUR_MS }
  );

  if (response.error) log.error(response.error);

  return {
    projectedRewards: response.data,
    ...response,
  };
}
