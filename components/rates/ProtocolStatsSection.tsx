/** @jsxImportSource theme-ui */
import { ReactNode, useMemo } from "react";
import { Box, Flex, Grid, Heading, Text } from "theme-ui";
import Skeleton from "react-loading-skeleton";
import BigNumber from "bignumber.js";
import round from "lodash/round";
import dayjs from "dayjs";
import { useRouter } from "next/router";
import useSWR from "swr";
import { StringifiableRecord, stringifyUrl } from "query-string";

import { Rate, Timeseries } from "@/types/models";
import { SupportedNetworks, SupportedResolutions } from "@/lib/constants";
import { URLParam } from "@/types/utils";
import WithTooltip from "@/components/WithTooltip";

const statColor = (stat?: number) => (!stat || stat === 0 ? "text" : stat > 0 ? "green" : "red");
const formatStat = (stat: number) => {
  const absStat = Math.abs(stat);
  return stat === 0 ? `${absStat}%` : stat > 0 ? `+${absStat}%` : `-${absStat}%`;
};

const useRates = (ticker: URLParam, query: StringifiableRecord) =>
  useSWR<Timeseries>(
    ticker
      ? stringifyUrl({
          url: `/api/v0.1/rates/${ticker}/series`,
          query,
        })
      : null
  );

type StatProps = {
  title: ReactNode;
};

export function Stat({ title, children }: React.PropsWithChildren<StatProps>): JSX.Element {
  return (
    <Box>
      <Box
        sx={{
          fontWeight: "semiBold",
          color: "#8E8E8E",
          fontSize: 0,
        }}
      >
        {title}
      </Box>
      <p sx={{ fontSize: 1, mt: 2, mb: 0, width: "100%", whiteSpace: "nowrap" }}>{children}</p>
    </Box>
  );
}

const roundedAverage = (timeframe: Timeseries, days: number): number => {
  const lastDays = timeframe.slice(-days);
  return round(lastDays.reduce((acc, [, value]) => value + acc, 0) / lastDays.length, 2);
};

const useTimeframeDiff = (timeframe?: Timeseries | { error: unknown }, daysBack = 1) =>
  useMemo(() => {
    if (timeframe !== undefined && Array.isArray(timeframe)) {
      const avg = roundedAverage(timeframe, daysBack);
      const dateRange = timeframe.slice(-daysBack * 2, -daysBack);
      const previousAvg = roundedAverage(dateRange, daysBack);
      const diff = avg === 0 ? 0.0 : round((avg - previousAvg) / previousAvg, 2);

      return [avg, diff];
    } else {
      return new Array(2);
    }
  }, [timeframe]);

type ProtocolStatsSectionProps = {
  rate?: Rate;
};

const twoMonthsAgo = dayjs().subtract(2, "months").startOf("day").toISOString();
const endOfToday = dayjs().add(1, "day").startOf("day").toISOString();

export default function ProtocolStatsSection({ rate }: ProtocolStatsSectionProps): JSX.Element | null {
  const router = useRouter();
  const ticker = router.query.ticker;
  const network = router.query?.network ?? SupportedNetworks.ETH_MAINNET;

  const { data: lastTwoMonthsDaily } = useRates(ticker, {
    from: twoMonthsAgo,
    to: endOfToday,
    network,
    resolution: SupportedResolutions.DAILY,
  });

  const [avg1D, diff1D] = useTimeframeDiff(lastTwoMonthsDaily);
  const [avg7D, diff7D] = useTimeframeDiff(lastTwoMonthsDaily, 7);
  const [avg30D, diff30D] = useTimeframeDiff(lastTwoMonthsDaily, 30);

  const [yesterday, today] = useMemo(
    () => lastTwoMonthsDaily?.map(([, , marketCap]) => (marketCap === null ? 0 : marketCap)).slice(-2) ?? [],
    [lastTwoMonthsDaily]
  );

  const marketCapDiff =
    yesterday && today ? (today === 0 ? 0.0 : round((today - yesterday) / yesterday, 2)) : undefined;

  return (
    <Grid columns={[2, 2, 4, 4]} gap={4} sx={{ maxWidth: "70.8rem" }}>
      <Stat title="Current APY % (24h)">
        <Text>{avg1D !== undefined ? `${avg1D}%` : <Skeleton width={60} />}</Text>
        <Text sx={{ color: statColor(diff1D), ml: 4 }}>
          {avg1D !== undefined ? formatStat(diff1D) : <Skeleton width={60} />}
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
          <Text>
            {rate ? (
              `$${rate.mktCap === null ? "N/A" : `${new BigNumber(rate.mktCap).toFormat(0)}`}`
            ) : (
              <Skeleton width={60} />
            )}
          </Text>
          <Text sx={{ color: statColor(marketCapDiff), ml: 4 }}>
            {marketCapDiff !== undefined ? formatStat(marketCapDiff) : <Skeleton width={60} />}
          </Text>
        </>
      </Stat>
      <Stat title="7D AVG APY %">
        <>
          <Text>{avg7D !== undefined ? `${avg7D}%` : <Skeleton width={60} />}</Text>
          <Text sx={{ color: statColor(diff7D), ml: 4 }}>
            {avg7D !== undefined ? formatStat(diff7D) : <Skeleton width={60} />}
          </Text>
        </>
      </Stat>
      <Stat title="30D AVG APY %">
        <>
          <Text>{avg30D !== undefined ? `${avg30D}%` : <Skeleton width={60} />}</Text>
          <Text sx={{ color: statColor(diff30D), ml: 4 }}>
            {avg30D !== undefined ? formatStat(diff30D) : <Skeleton width={60} />}
          </Text>
        </>
      </Stat>
    </Grid>
  );
}
