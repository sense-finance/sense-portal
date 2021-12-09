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

import protocolMeta from "@/lib/meta/protocol";
import { Rate, Timeseries } from "@/types/models";
import { SupportedNetworks, SupportedResolutions } from "@/lib/constants";
import { URLParam } from "@/types/utils";
import { NodeWithTooltip } from "../pool/Shared";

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
          fontWeight: "heavy",
          color: "mediumGray",
          fontSize: 1,
        }}
      >
        {title}
      </Box>
      <p sx={{ mt: 2, mb: 0, width: "100%", display: "inline-flex", justifyContent: "space-between" }}>
        {children}
      </p>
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
  const hasMeta = rate && protocolMeta[rate.protocol] !== undefined;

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
    <Flex
      sx={{
        mt: hasMeta ? [8, 8, 8, 9] : 5,
        pb: [3, 6],
        flexDirection: "column",
      }}
    >
      {hasMeta ? <Heading>About {rate.protocol}</Heading> : null}

      <Grid gap={9} columns={hasMeta ? [1, 1, 1, "1fr 40rem"] : 1} sx={{ mt: 6 }}>
        {hasMeta ? (
          <Box sx={{ pl: [0, 5] }}>
            {protocolMeta[rate.protocol].description.map((text: string) => (
              <p key={text.slice(0, 10)} sx={{ mt: 0 }}>
                <Text sx={{ fontSize: "1.8rem" }}>{text}</Text>
              </p>
            ))}
            <Box>
              <a
                target="_blank"
                href={protocolMeta[rate.protocol].link}
                rel="noreferrer"
                sx={{ variant: "links.primary" }}
              >
                Read more
              </a>
            </Box>
          </Box>
        ) : null}
        <Grid
          gap={[6, 6, 6, 8]}
          columns={hasMeta ? [1, 2] : [1, 2, 2, 4]}
          sx={{ pt: [4, 4, 0, 0], px: [4, 0], alignItems: "start", alignContent: "start" }}
        >
          <Stat title="CURRENT APY % (24h)">
            <Text sx={{ fontSize: 2 }}>{avg1D !== undefined ? `${avg1D}%` : <Skeleton width={60} />}</Text>
            <Text sx={{ fontSize: 2, color: statColor(diff1D) }}>
              {avg1D !== undefined ? formatStat(diff1D) : <Skeleton width={60} />}
            </Text>
          </Stat>
          <Stat
            title={
              <NodeWithTooltip
                side="top"
                content={`USD Market Cap of ${ticker}`}
                sx={{ width: "fit-content", color: "text" }}
              >
                MARKET CAP ($)
              </NodeWithTooltip>
            }
          >
            <>
              <Text sx={{ fontSize: 2 }}>
                {rate ? (
                  `$${rate.mktCap === null ? "N/A" : `${new BigNumber(rate.mktCap).toFormat(0)}`}`
                ) : (
                  <Skeleton width={60} />
                )}
              </Text>
              <Text sx={{ fontSize: 2, color: statColor(marketCapDiff) }}>
                {marketCapDiff !== undefined ? formatStat(marketCapDiff) : <Skeleton width={60} />}
              </Text>
            </>
          </Stat>
          <Stat title="7D AVG APY %">
            <>
              <Text sx={{ fontSize: 2 }}>{avg7D !== undefined ? `${avg7D}%` : <Skeleton width={60} />}</Text>
              <Text sx={{ fontSize: 2, color: statColor(diff7D) }}>
                {avg7D !== undefined ? formatStat(diff7D) : <Skeleton width={60} />}
              </Text>
            </>
          </Stat>
          <Stat title="30D AVG APY %">
            <>
              <Text sx={{ fontSize: 2 }}>
                {avg30D !== undefined ? `${avg30D}%` : <Skeleton width={60} />}
              </Text>
              <Text sx={{ fontSize: 2, color: statColor(diff30D) }}>
                {avg30D !== undefined ? formatStat(diff30D) : <Skeleton width={60} />}
              </Text>
            </>
          </Stat>
        </Grid>
      </Grid>
    </Flex>
  );
}
