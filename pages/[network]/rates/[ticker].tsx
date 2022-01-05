/** @jsxImportSource theme-ui */
import * as React from "react";
import { Box, Flex, Heading, Text, Link as InternalLink, Spinner } from "theme-ui";
import Skeleton from "react-loading-skeleton";
import Head from "next/head";
import dayjs from "dayjs";
import { useRouter } from "next/router";
import { useBreakpointIndex } from "@theme-ui/match-media";
import useSWR from "swr";
import dynamic from "next/dynamic";
import Link from "next/link";
import { stringifyUrl } from "query-string";

import protocolMeta from "@/lib/meta/protocol";
import PrimaryLayout from "@/components/Layouts/Primary";
import TabHeader from "@/components/TabHeader";
import ChartSubscriptions from "@/components/rates/Chart/Subscriptions";
import { bounce, fadeIn } from "@/lib/animation/keyframes";
import { SupportedNetworks, SupportedResolutions, timeframes } from "@/lib/constants";
import { getTickerMetadata, fetchJson, exportAsCsv, exportAsJson, getTargetUnderlying } from "@/lib/utils";
import { Timeseries } from "@/types/models";
import { getNetwork } from "@/lib/network";
import { usePositions, useRate } from "@/lib/hooks";
import ProtocolStatsSection from "@/components/rates/ProtocolStatsSection";
import { ZeroCard, ClaimCard } from "@/components/portfolio/PositionCard";
import TokenIcon from "@/components/TokenIcon";
import { chainApi } from "@/lib/api";
import useAccountsStore from "@/stores/accounts";
import TradeForm, { isValidTradeType, TradeType } from "@/components/rates/TradeForm";
import { URLParam } from "@/types/utils";
import { ParsedUrlQuery } from "querystring";

const TVChartContainer = dynamic(() => import("@/components/rates/Chart/TVChart"), {
  ssr: false,
});

function ArrowRightIcon(): JSX.Element {
  return (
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
  );
}

function ArrowDownIcon(): JSX.Element {
  return (
    <svg
      width="24"
      height="24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      sx={{ animation: `${bounce} 1s infinite` }}
    >
      <path
        d="M12 20.003v-16M5.001 13.003l7 7 7-7"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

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

function getMaturity(query: ParsedUrlQuery): number | undefined {
  const parsedMaturity =
    query.maturity && typeof query.maturity === "string" && Number.parseInt(query.maturity);
  return parsedMaturity && !Number.isNaN(parsedMaturity) ? parsedMaturity : undefined;
}

export default function Asset(): JSX.Element | null {
  const router = useRouter();
  const query = router.query;
  const maturity = getMaturity(query);
  const tradeType =
    typeof query.action === "string" && isValidTradeType(query.action)
      ? (query.action as TradeType)
      : "short";
  const network = query.network ?? SupportedNetworks.ETH_MAINNET;

  const userAccount = useAccountsStore((state) => state.currentAccount);
  const ticker = query.ticker?.toString() ?? "";
  const { positions } = usePositions(userAccount, ticker);
  const isWalletConnected = !!userAccount;

  const { rate: latestRate } = useRate(ticker);
  const { data: supportedTargets } = useSWR("sense-supported", chainApi.getSenseSupportedTargets);
  const isSupported = supportedTargets?.has(ticker?.toString() ?? "");
  const metadata = latestRate && protocolMeta[latestRate.protocol];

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

  const bpi = useBreakpointIndex();
  const exportRates = useRatesExporter(ticker, Array.isArray(network) ? network[0] : network);
  const tickerMetadata = getTickerMetadata(ticker);
  const heading = tickerMetadata
    ? `${tickerMetadata.title} ${latestRate?.underlying ? "– " + latestRate?.underlying : ""}`
    : ticker;

  if (!router.isReady) {
    return (
      <Flex sx={{ justifyContent: "center", alignItems: "center", height: "100vh" }}>
        <Spinner
          size={80}
          sx={{
            alignSelf: "center",
            mr: 2,
          }}
        />
      </Flex>
    );
  }

  return (
    <PrimaryLayout
      pageBackground="linear-gradient(171.99deg, rgba(137, 196, 253, 0.084) 28.41%, rgba(255, 255, 255, 0.084) 55.2%, rgba(246, 233, 243, 0.42) 86.2%), #FFFFFF"
      sx={{
        width: "100%",
        maxWidth: "90%",
        mx: "auto",
      }}
    >
      <Head>
        <title>Rates · {ticker}</title>
      </Head>

      <Box sx={{ animation: `${fadeIn} 350ms ease` }}>
        <Flex
          sx={{
            flexDirection: ["column", "column", "column", "row"],
            width: "100%",
            mt: -2,
          }}
        >
          <Box sx={{ flexGrow: 1 }}>
            <Flex sx={{ fontSize: 0, mb: 3 }}>
              <Link passHref href={`/${getNetwork()}/rates`}>
                <InternalLink sx={{ textDecoration: "none", color: "mediumGray" }}>Rates</InternalLink>
              </Link>
              <Box sx={{ mx: 2 }}>/</Box>
              {heading}
            </Flex>
            <Flex sx={{ alignItems: "center", mb: 3 }}>
              <TokenIcon
                protocol={tickerMetadata?.icon}
                token={getTargetUnderlying(ticker) ?? ""}
                scale={3.2}
                sx={{ mr: 3, mt: -2 }}
              />
              <Heading as="h4" sx={{ fontWeight: "body", fontSize: [4, 4, 5] }}>
                {heading}
              </Heading>
            </Flex>

            <ProtocolStatsSection rate={latestRate} />

            <Flex
              sx={{
                variant: "tab.group",
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: ["flex-start", "center"],
                mt: 7,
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

              <Flex>
                {timeframes.map((_timeframe) => (
                  <TabHeader
                    key={_timeframe.text}
                    selected={_timeframe.text === timeframe}
                    onClick={() => setTimeframe(_timeframe.text)}
                    sx={{
                      "&:last-of-type": {
                        pr: 0,
                      },
                    }}
                  >
                    {_timeframe.text.toUpperCase()}
                  </TabHeader>
                ))}
              </Flex>
            </Flex>
            <Box
              sx={{
                position: "relative",
                flex: "1 1 auto",
                height: "50rem",
                mx: (theme) => (theme.space ? [`-${theme.space[3]}`, 0] : "0.0rem"),
                mb: 3,
              }}
            >
              <TVChartContainer
                subNotifier={chartSubRef}
                symbol={ticker as string}
                timeframe={timeframe}
                underlying={latestRate?.underlying}
                noMktCap={!latestRate?.mktCap}
              />
              {positions && positions.length > 0 && (
                <Flex
                  py={3}
                  pl={3}
                  pr={4}
                  sx={{
                    backgroundColor: "white",
                    boxShadow: "lightPrimary",
                    borderRadius: "medium",
                    position: "absolute",
                    color: "primary",
                    bottom: "-7.7rem",
                    right: 0,
                  }}
                >
                  <Link passHref href={`/${getNetwork()}/rates/${ticker}#positions`}>
                    <InternalLink
                      sx={{
                        display: "inline-flex",
                        width: "fit-content",
                        cursor: "pointer",
                        fontSize: 1,
                      }}
                      variant="nostyle"
                    >
                      <ArrowDownIcon />
                      <span sx={{ pl: 2, lineHeight: "2.4rem" }}>Scroll to see the positions</span>
                    </InternalLink>
                  </Link>
                </Flex>
              )}
            </Box>
          </Box>

          {isSupported && (
            <TradeForm
              target={ticker}
              type={tradeType}
              maturity={maturity}
              sx={{ maxWidth: ["unset", "unset", "unset", "40rem"], ml: [0, 0, 0, "8rem"], mt: [6, 6, 6, 0] }}
            />
          )}
        </Flex>

        {isSupported && (
          <Flex sx={{ flexDirection: "column" }}>
            <Box>
              <Flex
                sx={{
                  margin: "auto",
                  mt: 3,
                  mb: 5,
                  width: "100%",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <Heading id="positions">Your Positions</Heading>
                <Link passHref href={`/${getNetwork()}/portfolio`}>
                  <InternalLink
                    sx={{ display: "inline-flex", width: "fit-content", cursor: "pointer" }}
                    variant="nostyle"
                  >
                    View all
                    <ArrowRightIcon />
                  </InternalLink>
                </Link>
              </Flex>
              {/* FIXME: Geez this is ugly */}
              {isWalletConnected ? (
                <>
                  {!positions ? (
                    <Flex sx={{ flexWrap: "wrap", gap: "5rem" }}>
                      {[...new Array(4)].map((_, i) => (
                        <Skeleton key={i} width="100%" height="44rem" sx={{ minWidth: "25rem" }} />
                      ))}
                    </Flex>
                  ) : positions.length === 0 ? (
                    <div>You have no positions</div>
                  ) : (
                    <Flex sx={{ flexWrap: "wrap", gap: "5rem" }}>
                      {positions.map((p) => {
                        const props = {
                          key: `${p.target}-${p.kind}-${p.maturity}`,
                          sx: { flex: "0 0 auto" },
                          showBuy: false,
                        };
                        return p.kind === "zero" ? (
                          <ZeroCard zero={p} {...props} />
                        ) : (
                          <ClaimCard claim={p} {...props} />
                        );
                      })}
                    </Flex>
                  )}
                </>
              ) : (
                <p>Connect a wallet to see your positions</p>
              )}
            </Box>
          </Flex>
        )}
        {metadata ? (
          <Heading sx={{ mt: metadata ? [8, 8, 8, 9] : 5 }}>About {latestRate.protocol}</Heading>
        ) : null}

        {metadata ? (
          <Box sx={{ pl: [0, 5], mt: 6 }}>
            {metadata.description.map((text: string) => (
              <p key={text.slice(0, 10)} sx={{ mt: 0 }}>
                <Text sx={{ fontSize: "1.8rem" }}>{text}</Text>
              </p>
            ))}
            <Box>
              <a target="_blank" href={metadata.link} rel="noreferrer" sx={{ variant: "links.primary" }}>
                Read more
              </a>
            </Box>
          </Box>
        ) : null}
      </Box>
    </PrimaryLayout>
  );
}
