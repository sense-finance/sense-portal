/** @jsxImportSource theme-ui */
import * as React from "react";
import { Box, Flex, Heading, Text, Button, Grid, Link as InternalLink } from "theme-ui";
import Skeleton from "react-loading-skeleton";
import Head from "next/head";
import dayjs from "dayjs";
import { useRouter } from "next/router";
import { useBreakpointIndex } from "@theme-ui/match-media";
import useSWR from "swr";
import dynamic from "next/dynamic";
import Link from "next/link";
import { stringifyUrl } from "query-string";

import PrimaryLayout from "@/components/Layouts/Primary";
import ChartSubscriptions from "@/components/rates/Chart/Subscriptions";
// import TickerSearch from "@/components/rates/TickerSearch";
import { fadeIn } from "@/lib/keyframes";
import { SupportedNetworks, SupportedResolutions, timeframes } from "@/lib/constants";
import { getTickerMetadata, fetchJson, exportAsCsv, exportAsJson } from "@/lib/utils";
import Timeseries from "@/types/timeseries";
import { getNetwork } from "@/lib/network";
import { usePositions } from "@/lib/hooks/chainQueries";
import ProtocolStatsSection from "@/components/rates/ProtocolStatsSection";
import { PositionCard } from "@/components/portfolio/PositionCard";
import Icon from "@/components/Icon";
import { useRate } from "@/lib/hooks";
import { chainApi } from "@/lib/api";
import useAccountsStore from "@/stores/accounts";
import TradeForm from "@/components/rates/TradeForm";
import { URLParam } from "@/types/utils";

const TVChartContainer = dynamic(() => import("@/components/rates/Chart/TVChart"), {
  ssr: false,
});

const monthAgo = dayjs().subtract(1, "months").startOf("day").toISOString();
const endOfToday = dayjs().add(1, "day").startOf("day").toISOString();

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

export default function Asset(): JSX.Element | null {
  const router = useRouter();
  const network = router.query?.network ?? SupportedNetworks.ETH_MAINNET;

  const userAccount = useAccountsStore((state) => state.currentAccount);
  const ticker = router.query.ticker;
  const { positions, isPending: isPositionsPending } = usePositions(userAccount, ticker?.toString());
  console.log(positions);
  const isWalletConnected = !!userAccount;

  const { rate: latestRate } = useRate(ticker?.toString());
  const { data: supportedTargets } = useSWR("sense-supported", chainApi.getSenseSupportedTargets);
  const isSupported = supportedTargets?.has(ticker?.toString() ?? "");

  const { data: lastMonthDaily } = useSWR<Timeseries | { error: unknown }>(
    ticker
      ? stringifyUrl({
          url: `/api/v0.1/rates/${ticker}/series`,
          query: {
            from: monthAgo,
            to: endOfToday,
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

  // Share a chart subscription object between this wrapper and the internals.
  // The wrapper will push data from subscriptions while the chart internals subscribe to it.
  const chartSubRef = React.useMemo(() => new ChartSubscriptions(), []);

  React.useEffect(() => {
    if (latestRate && latestRate.earn !== null) {
      const rateTick: [string, number] = [latestRate.timestamp, latestRate.earn];
      chartSubRef.newRateTick(rateTick);
      if (latestRate.mktCap !== null) {
        const mktCapTick: [string, number] = [latestRate.timestamp, latestRate.mktCap];
        chartSubRef.newMktCapTick(mktCapTick);
      }
    }
  }, [latestRate, chartSubRef]);

  const [timeframe, setTimeframe] = React.useState<typeof timeframes[number]["text"]>("7d");

  // const [compareList, setCompareList] = React.useState<string[]>([]);
  // const { data, error } = useSWR(`/api/hourly/${asset}?network=${getNetwork()}`);
  // const { data: d } = useSWRList(
  //   compareList.map((ticker) => `/api/hourly/${ticker}?network=${getNetwork()}`),
  //   (key) => fetch(key).then((resp) => resp.json())
  // );

  const bpi = useBreakpointIndex();
  const exportRates = useRatesExporter(ticker, Array.isArray(network) ? network[0] : network);

  if (ticker === undefined) return null;

  return (
    <PrimaryLayout sx={{ px: [0, 2, 4, 7] }}>
      <Head>
        <title>Rates · {ticker}</title>
      </Head>

      <Box sx={{ animation: `${fadeIn} 350ms ease`, width: "100%", maxWidth: "85%", mx: "auto" }}>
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
              <Flex sx={{ alignItems: "center" }}>
                <Link passHref href={`/${getNetwork()}/rates`}>
                  <InternalLink>
                    <Button
                      variant="outline"
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        color: "gray",
                        transition: "0.2s",
                        "&:hover": { color: "text" },
                      }}
                    >
                      <Icon name="chevronLeft" />
                    </Button>
                  </InternalLink>
                </Link>
                <Heading as="h4" sx={{ ml: 4, fontWeight: 300, fontSize: [4, 4, 5] }}>
                  {`${getTickerMetadata(ticker as string)?.title} ${
                    latestRate?.underlying ? "– " + latestRate?.underlying : ""
                  }` || ticker}
                </Heading>
              </Flex>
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

              <TVChartContainer
                subNotifier={chartSubRef}
                symbol={ticker as string}
                timeframe={timeframe}
                underlying={latestRate?.underlying}
                noMktCap={!latestRate?.mktCap}
              />
            </Box>
          </Flex>

          {isSupported && <TradeForm sx={{ maxWidth: "40rem", ml: "8rem" }} />}
        </Flex>

        <ProtocolStatsSection rate={latestRate} />

        {isSupported && (
          <Flex sx={{ flexDirection: "column" }}>
            <Box>
              <Flex
                sx={{
                  margin: "auto",
                  my: 5,
                  width: "100%",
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
              {/* FIXME: Geez this is ugly */}
              {isWalletConnected ? (
                <>
                  {isPositionsPending && (
                    <Grid gap="5.6rem 6.3rem" columns={[1, 2, 3, 4]}>
                      <Skeleton width="100%" height="44rem" />
                      <Skeleton width="100%" height="44rem" />
                      <Skeleton width="100%" height="44rem" />
                      <Skeleton width="100%" height="44rem" />
                    </Grid>
                  )}
                  {positions.length === 0 && !isPositionsPending ? (
                    <div>You have no positions</div>
                  ) : (
                    <Grid gap="5.6rem 6.3rem" columns={[1, 2, 3, 4]}>
                      {positions.map((p) => (
                        <PositionCard position={p} key={`${p.target}-${p.kind}-${p.maturity}`}></PositionCard>
                      ))}
                    </Grid>
                  )}
                </>
              ) : (
                <p>Connect a wallet to see your positions</p>
              )}
            </Box>
          </Flex>
        )}
      </Box>
    </PrimaryLayout>
  );
}
