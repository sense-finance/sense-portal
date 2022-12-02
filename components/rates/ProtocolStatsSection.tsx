/** @jsxImportSource theme-ui */
import { ReactNode, useMemo } from "react";
import { Box, Grid, Text, Flex } from "theme-ui";
import Skeleton from "react-loading-skeleton";
import BigNumber from "bignumber.js";
import round from "lodash/round";
import dayjs from "dayjs";

import { Timeseries } from "@/types/models";
import { useTimeseries } from "@/lib/hooks";
import { SupportedResolutions } from "@/lib/constants";
import { bigNumberKFormat } from "@/lib/utils";
import WithTooltip from "@/components/WithTooltip";
import { FullValueTooltip } from "@/components/portfolio/Shared";
import { DefiLlamaData } from "@/lib/api/yield";

const statColor = (stat?: number) => (!stat || stat === 0 ? "text" : stat > 0 ? "success" : "error");
const formatStat = (stat: number) => {
  const absStat = Math.abs(stat);
  return stat === 0 ? `0.00%` : stat > 0 ? `+${absStat}%` : `-${absStat}%`;
};

type StatProps = {
  title: ReactNode;
};

export function Stat({ title, children }: React.PropsWithChildren<StatProps>): JSX.Element {
  return (
    <Box>
      <Box
        sx={{
          fontWeight: "semiBold",
          color: "neutral",
          fontSize: 0,
        }}
      >
        {title}
      </Box>
      <Flex sx={{ fontSize: 1, mt: 2, mb: 0, width: "100%", whiteSpace: "nowrap" }}>{children}</Flex>
    </Box>
  );
}

const roundedAverage = (timeframe: Timeseries, days: number): number => {
  const lastDays = timeframe.slice(-days);
  return round(lastDays.reduce((acc, [, value]) => value + acc, 0) / lastDays.length, 2);
};

function useTimeframeDiff(timeframe?: Timeseries | { error: unknown }, daysBack = 1) {
  return useMemo(() => {
    if (timeframe !== undefined && Array.isArray(timeframe) && timeframe.length > 0) {
      const avg = roundedAverage(timeframe, daysBack);
      const dateRange = timeframe.slice(-daysBack * 2, -daysBack);
      const previousAvg = roundedAverage(dateRange, daysBack);
      const diff = avg === 0 ? 0.0 : round((avg - previousAvg) / previousAvg, 2);

      return [avg, diff];
    } else {
      return new Array(2);
    }
  }, [daysBack, timeframe]);
}
type ProtocolStatsSectionProps = {
  rate?: DefiLlamaData;
};

const twoMonthsAgo = dayjs().subtract(2, "months").startOf("day");
const endOfToday = dayjs().add(1, "day").startOf("day");

export default function ProtocolStatsSection({ rate }: ProtocolStatsSectionProps): JSX.Element | null {
  const ticker = rate?.targetSymbol;
  const { timeseries: lastTwoMonthsDaily, error: timeseriesError } = useTimeseries(
    ticker,
    twoMonthsAgo,
    endOfToday,
    SupportedResolutions.DAILY
  );

  const [avg1D, diff1D] = useTimeframeDiff(lastTwoMonthsDaily);
  const [avg7D] = useTimeframeDiff(lastTwoMonthsDaily, 7);
  const [avg30D] = useTimeframeDiff(lastTwoMonthsDaily, 30);

  const [yesterday, today] = useMemo(
    () => lastTwoMonthsDaily?.map(([, , marketCap]) => (marketCap === null ? 0 : marketCap)).slice(-2) ?? [],
    [lastTwoMonthsDaily]
  );

  const marketCapDiff =
    yesterday && today ? (today === 0 ? 0.0 : round((today - yesterday) / yesterday, 2)) : undefined;
  const mktCap = rate && rate.tvlUsd !== null && new BigNumber(rate.tvlUsd);
  const mktCapComponent = mktCap ? (
    <FullValueTooltip value={mktCap}>${bigNumberKFormat(mktCap)}</FullValueTooltip>
  ) : (
    "N/A"
  );

  return (
    <Grid columns={[2, 2, 4, 4]} gap={4} sx={{ maxWidth: "70.8rem" }}>
      <Stat title="Current APY % (24h)">
        <Text>{avg1D !== undefined ? `${avg1D}%` : timeseriesError ? "---" : <Skeleton width={60} />}</Text>
        <Text sx={{ color: statColor(diff1D), ml: 4 }}>
          {avg1D !== undefined ? formatStat(diff1D) : timeseriesError ? "---" : <Skeleton width={60} />}
        </Text>
      </Stat>
      <Stat
        title={
          <WithTooltip
            side="top"
            content={`USD Market Cap of ${ticker}`}
            sx={{ width: "fit-content", color: "text" }}
          >
            Market Cap ($)
          </WithTooltip>
        }
      >
        <>
          <Box sx={{ overflow: "hidden", textOverflow: "ellipsis" }}>
            {rate ? mktCapComponent : <Skeleton width={60} />}
          </Box>
          <Box sx={{ color: statColor(marketCapDiff), ml: 4 }}>
            {marketCapDiff !== undefined ? (
              formatStat(marketCapDiff)
            ) : timeseriesError ? (
              "---"
            ) : (
              <Skeleton width={60} />
            )}
          </Box>
        </>
      </Stat>
      <Stat title="7D AVG APY %">
        <>
          <Text>{avg7D !== undefined ? `${avg7D}%` : timeseriesError ? "---" : <Skeleton width={60} />}</Text>
        </>
      </Stat>
      <Stat title="30D AVG APY %">
        <>
          <Text>
            {avg30D !== undefined ? `${avg30D}%` : timeseriesError ? "---" : <Skeleton width={60} />}
          </Text>
        </>
      </Stat>
    </Grid>
  );
}
