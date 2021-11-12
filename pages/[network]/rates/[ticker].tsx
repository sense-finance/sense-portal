/** @jsxImportSource theme-ui */
import * as React from "react";
import { Box, Flex, Heading, Button, Grid, Link as InternalLink } from "theme-ui";
import Head from "next/head";
import dayjs from "dayjs";
import { useRouter } from "next/router";
import useSwr from "swr";
import dynamic from "next/dynamic";
import Link from "next/link";
import { stringifyUrl } from "query-string";

import PrimaryLayout from "@/components/Layouts/Primary";
import ChartSubscriptions from "@/components/rates/Chart/Subscriptions";
// import TickerSearch from "../../../components/rates/TickerSearch";
import { fadeIn } from "@/lib/keyframes";
import { SupportedNetworks, SupportedResolutions, timeframes } from "@/lib/constants";
import { getTickerMetadata } from "@/lib/utils";
import Timeseries from "@/types/timeseries";
import { getNetwork } from "@/lib/network";
import { usePositions } from "@/lib/hooks/chainQueries";
import TradeSection from "@/components/rates/TradeSection";
import ProtocolStatsSection from "@/components/rates/ProtocolStatsSection";
import InfoBox from "@/components/rates/InfoBox";
import { PositionCard } from "@/components/portfolio/PositionCard";
import { useRate } from "@/lib/hooks";
import useAccountsStore from "@/stores/accounts";

const TVChartContainer = dynamic(() => import("@/components/rates/Chart/TVChart"), {
  ssr: false,
});

const monthAgo = dayjs().subtract(1, "months").toISOString();
const now = dayjs().toISOString();

export default function Asset(): JSX.Element | null {
  const router = useRouter();
  const account = useAccountsStore((state) => state.currentAccount);
  const ticker = router.query.ticker;
  const network = router.query?.network ?? SupportedNetworks.ETH_MAINNET;
  const { positions } = usePositions(account, ticker?.toString());

  const { rate: latestRate } = useRate(ticker?.toString(), `${network}`);

  const { data: lastMonthDaily } = useSwr<Timeseries | { error: unknown }>(
    ticker
      ? stringifyUrl({
          url: `/api/v0.1/rates/${ticker}/series`,
          query: {
            from: monthAgo,
            to: now,
            network: SupportedNetworks.ETH_MAINNET,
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
  // const { data, error } = useSwr(`/api/hourly/${asset}?network=${getNetwork()}`);
  // const { data: d } = useSWRList(
  //   compareList.map((ticker) => `/api/hourly/${ticker}?network=${getNetwork()}`),
  //   (key) => fetch(key).then((resp) => resp.json())
  // );

  if (ticker === undefined) return null;

  return (
    <PrimaryLayout sx={{ backgroundColor: "#f7f8f9", px: 6 }}>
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
                {`${getTickerMetadata(ticker as string)?.title} ${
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
                noMktCap={latestRate ? latestRate.mktCap !== null : undefined}
              />
            </Box>
          </Flex>

          <Flex
            sx={{
              width: ["100%", "100%", "100%", "100rem"],
              flexDirection: ["column", "row", "row", "column"],
            }}
          >
            <TradeSection />
          </Flex>
        </Flex>

        <ProtocolStatsSection rate={latestRate} />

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
            {positions.length === 0 ? (
              <div>You have no positions</div>
            ) : (
              <Grid gap="5.6rem 6.3rem" columns={[1, 2, 3, 4]}>
                {positions.map((p) => (
                  <PositionCard position={p} key={`${p.target}-${p.kind}-${p.maturity}`}></PositionCard>
                ))}
              </Grid>
            )}
          </Box>

          {/* <Grid gap={[8]} columns={[1, 3]} sx={{ pt: ["4rem", "7rem"], px: [0, "2rem", "4rem", "6rem"] }}>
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
          */}
        </Flex>
      </Box>
    </PrimaryLayout>
  );
}
