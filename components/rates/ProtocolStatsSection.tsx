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

import protocolMeta from "@/lib/meta/protocolMeta";
import Rate from "@/types/rate";
import Timeseries from "@/types/timeseries";
import { StringifiableRecord, stringifyUrl } from "query-string";
import { SupportedResolutions } from "@/lib/constants";
import { fetchJson, exportAsCsv, exportAsJson } from "@/lib/utils";

type ProtocolStatProps = {
  title: string;
  children: React.ReactChild;
};

function ProtocolStat({ title, children }: ProtocolStatProps): JSX.Element {
  return (
    <Box sx={{ px: 3 }}>
      <h6 sx={{ m: 0, fontSize: 2, fontWeight: "bold" }}>{title}</h6>
      <p sx={{ mt: 2, mb: 0, width: "100%", display: "inline-flex", justifyContent: "space-between" }}>
        {children}
      </p>
    </Box>
  );
}

type TickerType = string | string[] | undefined;

const useRates = (ticker: TickerType, query: StringifiableRecord) =>
  useSWR<Timeseries | { error: unknown }>(
    ticker
      ? stringifyUrl({
          url: `/api/v0.1/rates/${ticker}/series`,
          query,
        })
      : null
  );

const useMonthsBackToNow = (numberOfMonthsBack: number) =>
  React.useMemo(
    () => [dayjs().subtract(numberOfMonthsBack, "months").toISOString(), dayjs().toISOString()],
    []
  );

const roundedAverage = (timeframe: Timeseries, days: number): number => {
  const lastDays = timeframe.slice(-days);
  return round(lastDays.reduce((acc, [, value]) => value + acc, 0) / lastDays.length, 2);
};

const useTimeframeDiff = (timeframe?: Timeseries | { error: unknown }, daysBack = 1) =>
  React.useMemo(() => {
    if (timeframe !== undefined && Array.isArray(timeframe)) {
      const avg = roundedAverage(timeframe, daysBack);
      const dateRange = timeframe.slice(-daysBack * 2 - 2, -daysBack - 1);
      const previousAvg = roundedAverage(dateRange, daysBack);
      const diff = avg === 0 ? 0.0 : round((avg - previousAvg) / previousAvg, 2);

      return [avg, diff];
    } else {
      return new Array(2);
    }
  }, [timeframe]);

const useRatesExporter = (ticker: TickerType, network: string) =>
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

export default function ProtocolStatsSection({ rate }: ProtocolStatsSectionProps): JSX.Element | null {
  const hasMeta = rate && protocolMeta[rate.protocol] !== undefined;

  const bpi = useBreakpointIndex();

  const router = useRouter();
  const ticker = router.query.ticker;
  const network = router.query?.network ?? "eth-mainnet";

  const [twoMonthsAgo, now] = useMonthsBackToNow(2);

  const { data: lastTwoMonthsDaily } = useRates(ticker, {
    from: twoMonthsAgo,
    to: now,
    // FIXME: Shouldn't be static.
    network,
    resolution: SupportedResolutions.DAILY,
  });

  const [avg1D, diff1D] = useTimeframeDiff(lastTwoMonthsDaily);
  const [avg7D, diff7D] = useTimeframeDiff(lastTwoMonthsDaily, 7);
  const [avg30D, diff30D] = useTimeframeDiff(lastTwoMonthsDaily, 30);

  const exportRates = useRatesExporter(ticker, Array.isArray(network) ? network[0] : network);

  return hasMeta ? (
    <Flex
      sx={{
        mt: [8, 8, 8, 9],
        pb: [3, 6],
        flexDirection: "column",
        width: "100%",
      }}
    >
      <Heading
        sx={{ minWidth: 7, display: "inline-flex", justifyContent: "space-between", alignItems: "baseline" }}
      >
        About {rate.protocol}
        {bpi > 2 ? (
          <Flex sx={{ fontSize: 3, fontWeight: "normal" }}>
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

      <Grid gap={[2, 2, 7, 7]} columns={[1, 1, 2, 2]} sx={{ mt: 6 }}>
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
        <Grid gap={[3, 3, 6, 6]} columns={[4, 4, 2, 2]} sx={{ px: 4, alignItems: "center" }}>
          <ProtocolStat title="CURRENT APY % (24h)">
            <>
              <Text sx={{ fontSize: 4 }}>{avg1D !== undefined ? `${avg1D}%` : <Skeleton width={60} />}</Text>
              <Text sx={{ fontSize: 4, color: diff1D > 0 ? "green" : "red" }}>
                {avg1D !== undefined ? (
                  `${diff1D > 0 ? "+" : "-"}${Math.abs(diff1D)}%`
                ) : (
                  <Skeleton width={60} />
                )}
              </Text>
            </>
          </ProtocolStat>
          <ProtocolStat title="TVL (1h)">
            <>
              <Text sx={{ fontSize: 4 }}>
                {rate ? (
                  // FIXME: account for yvusdc error where we don't factor for decimal number correctly
                  `${rate.tal > 1 ? `${new BigNumber(rate.tal).toFormat(0)} ${rate.underlying}` : "N/A"}`
                ) : (
                  <Skeleton width={60} />
                )}
              </Text>
            </>
          </ProtocolStat>
          <ProtocolStat title="7D AVG APY %">
            <>
              <Text sx={{ fontSize: 4 }}>{avg7D !== undefined ? `${avg7D}%` : <Skeleton width={60} />}</Text>
              <Text sx={{ fontSize: 4, color: diff7D > 0 ? "green" : "red" }}>
                {avg7D !== undefined ? (
                  `${diff7D > 0 ? "+" : "-"}${Math.abs(diff7D)}%`
                ) : (
                  <Skeleton width={60} />
                )}
              </Text>
            </>
          </ProtocolStat>
          <ProtocolStat title="30D AVG APY %">
            <>
              <Text sx={{ fontSize: 4 }}>
                {avg30D !== undefined ? `${avg30D}%` : <Skeleton width={60} />}
              </Text>
              <Text sx={{ fontSize: 4, color: diff30D > 0 ? "green" : "red" }}>
                {avg30D !== undefined ? (
                  `${diff30D > 0 ? "+" : "-"}${Math.abs(diff30D)}%`
                ) : (
                  <Skeleton width={60} />
                )}
              </Text>
            </>
          </ProtocolStat>
        </Grid>
      </Grid>
    </Flex>
  ) : null;
}
