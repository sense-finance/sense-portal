/** @jsxImportSource theme-ui */
import * as React from "react";
import { Box, Flex, Grid, Heading, Text } from "theme-ui";
import { useBreakpointIndex } from "@theme-ui/match-media";
import Skeleton from "react-loading-skeleton";
import BigNumber from "bignumber.js";
import round from "lodash/round";
import dayjs from "dayjs";
import { useRouter } from "next/router";
import useSWR from "swr";
import { StringifiableRecord, stringifyUrl } from "query-string";

import protocolMeta from "@/lib/meta/protocolMeta";
import Rate from "@/types/rate";
import Timeseries from "@/types/timeseries";
import { SupportedNetworks, SupportedResolutions } from "@/lib/constants";
import { fetchJson, exportAsCsv, exportAsJson } from "@/lib/utils";
import InfoBox from "@/components/rates/InfoBox";
import { URLParam } from "@/types/utils";

const useRates = (ticker: URLParam, query: StringifiableRecord) =>
  useSWR<Timeseries>(
    ticker
      ? stringifyUrl({
          url: `/api/v0.1/rates/${ticker}/series`,
          query,
        })
      : null
  );

const roundedAverage = (timeframe: Timeseries, days: number): number => {
  const lastDays = timeframe.slice(-days);
  return round(lastDays.reduce((acc, [, value]) => value + acc, 0) / lastDays.length, 2);
};

const useTimeframeDiff = (timeframe?: Timeseries | { error: unknown }, daysBack = 1) =>
  React.useMemo(() => {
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

const useRatesExporter = (ticker: URLParam, network: string) =>
  React.useCallback(
    (type: "JSON" | "CSV") => {
      fetchJson(
        stringifyUrl({
          url: `/api/v0.1/rates/${ticker}/series`,
          query: {
            from: dayjs().subtract(1, "year").toISOString(),
            to: dayjs().toISOString(),
            network,
            resolution: SupportedResolutions.DAILY,
          },
        })
      ).then((rates: Timeseries) => {
        const data = rates
          .map(([date, rate]) => ({
            date,
            rate,
          }))
          .filter((d) => d.rate !== null);

        const name = `${ticker}-daily-rates-${new Date().toISOString()}`;
        if (type === "JSON") {
          exportAsJson(data, name);
        } else {
          exportAsCsv(data, name);
        }
      });
    },
    [ticker]
  );

type ProtocolStatsSectionProps = {
  rate?: Rate;
};

const twoMonthsAgo = dayjs().subtract(2, "months").startOf("day").toISOString();
const endOfToday = dayjs().add(1, "day").startOf("day").toISOString();

export default function ProtocolStatsSection({ rate }: ProtocolStatsSectionProps): JSX.Element | null {
  const hasMeta = rate && protocolMeta[rate.protocol] !== undefined;

  const bpi = useBreakpointIndex();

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

  const [yesterday, today] = React.useMemo(
    () => lastTwoMonthsDaily?.map(([, , marketCap]) => (marketCap === null ? 0 : marketCap)).slice(-2) ?? [],
    [lastTwoMonthsDaily]
  );

  const marketCapDiff =
    yesterday && today ? (today === 0 ? 0.0 : round((today - yesterday) / yesterday, 2)) : undefined;

  const exportRates = useRatesExporter(ticker, Array.isArray(network) ? network[0] : network);

  return (
    <Flex
      sx={{
        mt: hasMeta ? [8, 8, 8, 9] : 5,
        pb: [3, 6],
        flexDirection: "column",
        width: "100%",
      }}
    >
      {hasMeta ? (
        <Heading
          sx={{
            minWidth: 7,
            display: "inline-flex",
            justifyContent: "space-between",
            alignItems: "baseline",
          }}
        >
          About {rate.protocol}
          {bpi > 2 ? (
            <Flex sx={{ fontSize: 2, fontWeight: "normal" }}>
              <Text
                sx={{
                  textDecoration: "underline",
                  cursor: "pointer",
                  textDecorationStyle: "dotted",
                  "&:hover": { textDecoration: "none" },
                }}
                onClick={() => exportRates("CSV")}
              >
                CSV
              </Text>
              {","}&nbsp;
              <Text
                sx={{
                  textDecoration: "underline",
                  cursor: "pointer",
                  textDecorationStyle: "dotted",
                  "&:hover": { textDecoration: "none" },
                }}
                onClick={() => exportRates("JSON")}
              >
                JSON
              </Text>
            </Flex>
          ) : null}
        </Heading>
      ) : null}

      <Grid gap={[2, 2, 7, 7]} columns={hasMeta ? [1, 1, 2, 2] : 1} sx={{ mt: 6 }}>
        {hasMeta ? (
          <Box sx={{ pl: 4 }}>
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
          gap={[3, 3, 6, 8]}
          columns={hasMeta ? [1, 2] : [1, 2, 2, 4]}
          sx={{ pt: [4, 4, 0, 0], px: [4, 0], alignItems: "center" }}
        >
          <InfoBox flex title="CURRENT APY % (24h)">
            <Text sx={{ fontSize: 2 }}>{avg1D !== undefined ? `${avg1D}%` : <Skeleton width={60} />}</Text>
            <Text sx={{ fontSize: 2, color: diff1D > 0 ? "green" : "red" }}>
              {avg1D !== undefined ? (
                `${diff1D > 0 ? "+" : "-"}${Math.abs(diff1D)}%`
              ) : (
                <Skeleton width={60} />
              )}
            </Text>
          </InfoBox>
          <InfoBox flex title="Market Cap">
            <>
              <Text sx={{ fontSize: 2 }}>
                {rate ? (
                  `$${rate.mktCap === null ? "N/A" : `${new BigNumber(rate.mktCap).toFormat(0)}`}`
                ) : (
                  <Skeleton width={60} />
                )}
              </Text>
              <Text sx={{ fontSize: 2, color: (marketCapDiff ?? 0) > 0 ? "green" : "red" }}>
                {marketCapDiff !== undefined ? (
                  `${marketCapDiff > 0 ? "+" : "-"}${Math.abs(marketCapDiff)}%`
                ) : (
                  <Skeleton width={60} />
                )}
              </Text>
            </>
          </InfoBox>
          <InfoBox flex title="7D AVG APY %">
            <>
              <Text sx={{ fontSize: 2 }}>{avg7D !== undefined ? `${avg7D}%` : <Skeleton width={60} />}</Text>
              <Text sx={{ fontSize: 2, color: diff7D > 0 ? "green" : "red" }}>
                {avg7D !== undefined ? (
                  `${diff7D > 0 ? "+" : "-"}${Math.abs(diff7D)}%`
                ) : (
                  <Skeleton width={60} />
                )}
              </Text>
            </>
          </InfoBox>
          <InfoBox flex title="30D AVG APY %">
            <>
              <Text sx={{ fontSize: 2 }}>
                {avg30D !== undefined ? `${avg30D}%` : <Skeleton width={60} />}
              </Text>
              <Text sx={{ fontSize: 2, color: diff30D > 0 ? "green" : "red" }}>
                {avg30D !== undefined ? (
                  `${diff30D > 0 ? "+" : "-"}${Math.abs(diff30D)}%`
                ) : (
                  <Skeleton width={60} />
                )}
              </Text>
            </>
          </InfoBox>
        </Grid>
      </Grid>
    </Flex>
  );
}
