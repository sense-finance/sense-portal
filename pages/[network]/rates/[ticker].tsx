/** @jsxImportSource theme-ui */
import { Box, Flex, Heading, Text, Button, Grid, Link as InternalLink } from "theme-ui";
import * as React from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import useSwr from "swr";
import dynamic from "next/dynamic";
import { stringifyUrl } from "query-string";
import round from "lodash/round";
import Skeleton from "react-loading-skeleton";
import Bignumber from "bignumber.js";

import PrimaryLayout from "@/components/Layouts/Primary";
import ChartSubscriptions from "@/components/rates/Chart/Subscriptions";
// import TickerSearch from "../../../components/rates/TickerSearch";

import { fadeIn } from "@/lib/keyframes";
import { SupportedResolutions, timeframes } from "@/lib/constants";

import Rate from "@/types/rate";
import { fetchJson, exportAsCsv, exportAsJson, getTickerTitle } from "@/lib/utils";
import dayjs from "dayjs";
import Timeseries from "@/types/timeseries";
import protocolMeta from "@/lib/meta/protocolMeta";
import { useBreakpointIndex } from "@theme-ui/match-media";
import Link from "next/link";
import PositionList from "@/components/portfolio/PositionList";
import { getNetwork } from "@/lib/network";
import { Position } from "@/types/token";

const STUB_POSITIONS: Array<Position> = [
  {
    target: { name: "cDai", balance: 32000.1, symbol: "cDai", apy: 6 },
    sToken: { name: "scDai", balance: 22213.2, symbol: "scDai", apy: 7 },
    zeros: {
      name: "cDai Zeros",
      balance: 9345.2,
      symbol: "cDai-z",
      impliedRate: 10,
      fixedRate: 7,
      maturity: dayjs().month(10).date(1).year(2021).toDate(),
      profit: -9.5,
    },
    claims: {
      name: "cDai Claims",
      balance: 12114.33,
      symbol: "cDai-c",
      impliedRate: 10,
      accruedInterest: 3,
      maturity: dayjs().month(9).date(1).year(2021).toDate(),
      profit: 4.2,
    },
  },
];

const TVChartContainer = dynamic(() => import("@/components/rates/Chart/TVChart"), {
  ssr: false,
});

type InfoBoxProps = {
  title: string;
};

function InfoBox({ title, children }: React.PropsWithChildren<InfoBoxProps>): JSX.Element {
  return (
    <Box>
      <Flex
        sx={{
          width: "fit-content",
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: "#EAEBEE",
          borderRadius: "round",
          py: "0.4rem",
          px: "1rem",
          textTransform: "uppercase",
          fontWeight: "bold",
          color: "text",
        }}
      >
        {title}
      </Flex>
      <p>{children}</p>
    </Box>
  );
}

export default function Asset(): JSX.Element | null {
  const {
    query: { ticker },
  } = useRouter();
  const router = useRouter();
  const bpi = useBreakpointIndex();

  const { data: latestRate } = useSwr<Rate>(
    ticker
      ? stringifyUrl({
          url: `/api/v0.1/rates/${ticker}/latest`,
          query: {
            network: "eth-mainnet",
          },
        })
      : null,
    { refreshInterval: 1000 }
  );

  const [monthAgo, now] = React.useMemo(
    () => [dayjs().subtract(1, "months").toISOString(), dayjs().toISOString()],
    []
  );

  const { data: lastMonthDaily } = useSwr<Timeseries | { error: any }>(
    ticker
      ? stringifyUrl({
          url: `/api/v0.1/rates/${ticker}/series`,
          query: {
            from: monthAgo,
            to: now,
            network: "eth-mainnet",
            resolution: SupportedResolutions.DAILY,
          },
        })
      : null
  );

  React.useEffect(() => {
    if (
      lastMonthDaily &&
      Object.prototype.hasOwnProperty.call(lastMonthDaily, "error") &&
      typeof window !== "undefined"
    ) {
      router.replace(`/404`);
    }
  }, [lastMonthDaily]);

  const [avg7D, avg30D] = React.useMemo(() => {
    if (lastMonthDaily !== undefined && Array.isArray(lastMonthDaily)) {
      const last7 = lastMonthDaily.slice(-7);
      const avg7D = round(last7.reduce((acc, [_, value]) => value + acc, 0) / 7, 2);

      const last30 = lastMonthDaily.slice(-30);
      const avg30D = round(
        last30.reduce((acc, [_, value]) => value + acc, 0) / Math.min(30, lastMonthDaily.length),
        2
      );
      return [avg7D, avg30D];
    } else {
      return new Array(2);
    }
  }, [lastMonthDaily]);

  // Share a chart subscription object between this wrapper and the internals.
  // The wrapper will push data from subscriptions while the chart internals subscribe to it.
  const chartSubRef = React.useMemo(() => new ChartSubscriptions(), []);

  React.useEffect(() => {
    if (latestRate && latestRate.earn !== null) {
      const rateTick: [string, number] = [latestRate.timestamp, latestRate.earn];
      chartSubRef.newRateTick(rateTick);
      const talTick: [string, number] = [latestRate.timestamp, latestRate.tal];
      chartSubRef.newTalTick(talTick);
    }
  }, [latestRate, chartSubRef]);

  const exportRates = React.useCallback(
    (type: "JSON" | "CSV") => {
      fetchJson(
        stringifyUrl({
          url: `/api/v0.1/rates/${ticker}/series`,
          query: {
            from: dayjs().subtract(1, "year").toISOString(),
            to: dayjs().toISOString(),
            network: "eth-mainnet",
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

  const [timeframe, setTimeframe] = React.useState<typeof timeframes[number]["text"]>("7d");

  // const [compareList, setCompareList] = React.useState<string[]>([]);
  // const { data, error } = useSwr(`/api/hourly/${asset}?network=${getNetwork()}`);
  // const { data: d } = useSWRList(
  //   compareList.map((ticker) => `/api/hourly/${ticker}?network=${getNetwork()}`),
  //   (key) => fetch(key).then((resp) => resp.json())
  // );

  const hasMeta = latestRate && protocolMeta[latestRate.protocol] !== undefined;
  if (ticker === undefined) return null;
  return (
    <PrimaryLayout sx={{ backgroundColor: "#f7f8f9", px: 4 }}>
      <Head>
        <title>Rates · {ticker}</title>
      </Head>

      <Box sx={{ animation: `${fadeIn} 350ms ease` }}>
        <Flex
          sx={{
            height: ["60.0rem", "80.0rem", "100.0rem", "60.0rem"],
            width: "100%",
            flexDirection: ["column", "column", "column", "row"],
          }}
        >
          <Flex
            sx={{
              flexDirection: "column",
              height: "100%",
              width: "100%",
              mr: [0, 0, 0, 8],
            }}
          >
            <Flex
              sx={{
                flexDirection: ["column", "row"],
                justifyContent: "space-between",
                alignItems: ["flex-start", "center"],
                mb: [3, 3, 3, 0],
              }}
            >
              <Heading as="h4" sx={{ fontWeight: 300, fontSize: [4, 4, 5] }}>
                {`${getTickerTitle(ticker as string)} ${
                  latestRate?.underlying ? "– " + latestRate?.underlying : ""
                }` || ticker}
              </Heading>
              <Flex sx={{ mb: [3, 3], mt: [3, 3] }}>
                {timeframes.map((_timeframe, i) => (
                  <Button
                    key={i}
                    variant="smallPrimary"
                    sx={{
                      fontSize: 1,
                      borderRadius: "medium",
                      bg: "inherit",
                      color: "text",
                      ...(_timeframe.text === timeframe && {
                        backgroundColor: "#313A47",
                        color: "white",
                      }),
                      "&:hover": {
                        backgroundColor: _timeframe.text === timeframe ? undefined : "#e9ecf0",
                      },
                    }}
                    onClick={() => setTimeframe(_timeframe.text)}
                  >
                    {_timeframe.text.toUpperCase()}
                  </Button>
                ))}
              </Flex>
            </Flex>

            <Box
              sx={{
                flex: "1 1 auto",
                height: "100%",
                mx: (theme) => (theme.space ? [`-${theme.space[3]}`, 0] : "0.0rem"),
              }}
            >
              <TVChartContainer
                subNotifier={chartSubRef}
                symbol={ticker as string}
                timeframe={timeframe}
                underlying={latestRate?.underlying}
                noTal={latestRate ? latestRate.tal < 1 : undefined}
              />
            </Box>
          </Flex>

          {/* Divider */}
          <div sx={{ borderLeft: "0.1rem solid", borderColor: "text", opacity: 0.1, my: [3, 3, 3, 8] }} />

          <Flex
            sx={{
              justifyContent: "center",
              alignItems: ["left", "center", "center", "flex-start"],
              width: ["100%", "100%", "100%", "30.0rem"],
              flexDirection: ["column", "row", "row", "column"],
              mx: [0, 0, 0, 8],
              mt: 3,
            }}
          >
            <Flex sx={{ mb: [3, 0, 0, 4], mr: [4, 4, 4, 0] }}>
              <Flex sx={{ flexDirection: "column", mr: 5 }}>
                <Text as="h4" sx={{ fontSize: 4 }}>
                  7d
                </Text>
                <Text sx={{ fontSize: 3 }}>
                  {avg7D !== undefined ? `${avg7D}%` : <Skeleton width={60} />}
                </Text>
              </Flex>

              <Flex sx={{ flexDirection: "column" }}>
                <Text as="h4" sx={{ fontSize: 4 }}>
                  30d
                </Text>
                <Text sx={{ fontSize: 3 }}>
                  {avg30D !== undefined ? `${avg30D}%` : <Skeleton width={60} />}
                </Text>
              </Flex>
            </Flex>

            <Flex sx={{ flexDirection: ["row", "row", "row", "column"] }}>
              <Flex sx={{ flexDirection: "column", mb: [0, 0, 0, 4], mr: [4, 4, 4, 0] }}>
                <Text as="h4" sx={{ fontSize: 4 }}>
                  Total Amount Locked (TAL)
                </Text>
                <Text sx={{ fontSize: 3 }}>
                  {latestRate ? (
                    // FIXME: account for yvusdc error where we don't factor for decimal number correctly
                    `${
                      latestRate.tal > 1
                        ? `${new Bignumber(latestRate.tal).toFormat(0)} ${latestRate.underlying}`
                        : "N/A"
                    }`
                  ) : (
                    <Skeleton width={60} />
                  )}
                </Text>
              </Flex>

              {hasMeta && latestRate ? (
                <Flex sx={{ flexDirection: "column", mb: [0, 0, 0, 4] }}>
                  <Text as="h4" sx={{ fontSize: 4 }}>
                    Yield Source
                  </Text>
                  <Text sx={{ fontSize: 3 }}>{protocolMeta[latestRate.protocol].yieldSource}</Text>
                </Flex>
              ) : null}
            </Flex>

            {bpi > 2 ? (
              <Flex>
                <Text
                  sx={{ textDecoration: "underline", cursor: "pointer", textDecorationStyle: "dotted" }}
                  onClick={() => exportRates("CSV")}
                >
                  CSV
                </Text>
                {","}&nbsp;
                <Text
                  sx={{ textDecoration: "underline", cursor: "pointer", textDecorationStyle: "dotted" }}
                  onClick={() => exportRates("JSON")}
                >
                  JSON
                </Text>{" "}
              </Flex>
            ) : null}

            {/* <Flex sx={{ mt: 3, width: "100%" }}>
              <Text
                sx={{ textDecoration: "underline", cursor: "pointer", textDecorationStyle: "dotted" }}
                onClick={exportRates}
              >
                Template Data Analysis
              </Text>
            </Flex> */}
          </Flex>
        </Flex>

        {hasMeta && latestRate ? (
          <Flex sx={{ width: "100%", justifyContent: "center" }}>
            <Flex
              sx={{
                mt: [8, 8, 8, 9],
                px: [3, 6],
                pb: [3, 6],
                flexDirection: "column",
                width: ["100%", "55.0rem", "70.0rem", "100.0rem"],
              }}
            >
              <Heading sx={{ minWidth: 7 }}>About {latestRate.protocol}</Heading>

              <Flex sx={{ width: "100%", mt: 6, justifyContent: "center" }}>
                <Box sx={{ width: "68.4rem" }}>
                  {protocolMeta[latestRate.protocol].description.map((text, i) => (
                    <p key={i}>
                      <Text sx={{ fontSize: "1.8rem" }}>{text}</Text>
                    </p>
                  ))}
                  <Box>
                    <a
                      target="_blank"
                      href={protocolMeta[latestRate.protocol].link}
                      rel="noreferrer"
                      sx={{ variant: "links.primary" }}
                    >
                      Read more
                    </a>
                  </Box>
                </Box>
              </Flex>
            </Flex>
          </Flex>
        ) : null}

        <Flex sx={{ flexDirection: "column" }}>
          <Flex
            sx={{
              margin: "auto",
              pt: 5,
              px: [3, 6],
              width: ["100%", "55.0rem", "70.0rem", "100.0rem"],
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Heading>Your Positions</Heading>
            <Link passHref href={`/${getNetwork()}/portfolio`}>
              <InternalLink
                sx={{ display: "inline-flex", width: "fit-content", cursor: "pointer" }}
                variant="nostyle"
              >
                View all
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 20 20"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  sx={{ ml: 2 }}
                >
                  <path
                    d="M3.6665 11H18.3332"
                    stroke="black"
                    strokeWidth="1.83333"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M11.9165 4.5835L18.3332 11.0002L11.9165 17.4168"
                    stroke="black"
                    strokeWidth="1.83333"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </InternalLink>
            </Link>
          </Flex>

          <Grid
            gap={[3, 3, 4, 5]}
            columns={[1, 2, 3, 4]}
            sx={{ pt: ["4rem", "7rem"], px: [0, "2rem", "4rem", "6rem"] }}
          >
            <PositionList positions={STUB_POSITIONS} />
          </Grid>

          <Grid gap={[8]} columns={[1, 3]} sx={{ pt: ["4rem", "7rem"], px: [0, "2rem", "4rem", "6rem"] }}>
            <InfoBox title="Supercharge">
              Did you know that Supercharge can do this and that and also cool thing is that it can do
              something else aswell!
            </InfoBox>
            <InfoBox title="Recycle Claims">
              Did you know that Recycle Claims can do this and that and also cool thing is that it can do
              something else aswell!
            </InfoBox>
            <InfoBox title="Lend">
              Did you know that Lend can do this and that and also cool thing is that it can do something else
              aswell!
            </InfoBox>
          </Grid>
        </Flex>
      </Box>
    </PrimaryLayout>
  );
}
