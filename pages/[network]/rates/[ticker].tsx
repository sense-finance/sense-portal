/** @jsxImportSource theme-ui */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Box, Flex, Heading, Text, Link as InternalLink, Spinner, useThemeUI } from "theme-ui";
import Head from "next/head";
import dayjs from "dayjs";
import { useRouter } from "next/router";
import { useBreakpointIndex } from "@theme-ui/match-media";
import dynamic from "next/dynamic";
import Link from "next/link";
import Skeleton from "react-loading-skeleton";

import projectMeta from "@/lib/meta/project";
import PrimaryLayout from "@/components/Layouts/Primary";
import TabHeader from "@/components/TabHeader";
import ChartSubscriptions from "@/components/rates/Chart/Subscriptions";
import { bounce, fadeIn } from "@/lib/animation/keyframes";
import { SupportedResolutions, timeframes } from "@/lib/constants";
import {
  getTickerMetadata,
  exportAsCsv,
  exportAsJson,
  getTargetUnderlying,
  tickerToTarget,
  formatTargetSymbol,
} from "@/lib/utils";
import { Timeseries } from "@/types/models";
import { getNetwork } from "@/lib/network";
import { usePositions, useRate, useTimeseries, useSenseSupported } from "@/lib/hooks";
import ProtocolStatsSection from "@/components/rates/ProtocolStatsSection";
import TokenIcon from "@/components/TokenIcon";
import { backendApi, yieldApi } from "@/lib/api";
import useAccountsStore from "@/stores/accounts";
import TradeForm, { isValidTradeType, TradeType } from "@/components/rates/TradeForm";
import PositionsSection from "@/components/portfolio/PositionsSection";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { addTokenToWallet } from "@/lib/api/wallet";
import { getRatesDetailPath } from "@/lib/router";

let positionObserver: IntersectionObserver | null = null;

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
        stroke="currentColor"
        strokeWidth="1.83333"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M11.9165 4.5835L18.3332 11.0002L11.9165 17.4168"
        stroke="currentColor"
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

const monthAgo = dayjs().subtract(1, "months").startOf("day");
const endOfToday = dayjs().add(1, "day").startOf("day");

const useRatesExporter = (ticker: string) =>
  useCallback(
    (type: "JSON" | "CSV") => {
      yieldApi
        .getTimeseries(ticker, dayjs().subtract(1, "year"), dayjs(), SupportedResolutions.DAILY)
        .then((rates: Timeseries) => {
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
  const query = router.query;

  const [defaultTradeType] = useState<TradeType>(() => {
    const tradeType =
      typeof query.action === "string" && isValidTradeType(query.action)
        ? (query.action as TradeType)
        : "short";
    return tradeType;
  });
  const [defaultMaturity] = useState<undefined | number>(() => {
    const parsedMaturity =
      query.maturity && typeof query.maturity === "string" && Number.parseInt(query.maturity);
    return parsedMaturity && !Number.isNaN(parsedMaturity) ? parsedMaturity : undefined;
  });

  const userAccount = useAccountsStore((state) => state.currentAccount);
  const isWalletConnected = !!userAccount;

  const ticker = query.ticker?.toString() ?? "";
  const target = tickerToTarget(ticker);
  const { positions } = usePositions(userAccount?.address, target);

  const { rate: latestRate, error: rateError } = useRate(ticker);
  const rateIsPending = latestRate === undefined;
  const { supportedTargets } = useSenseSupported();
  const isSupported = supportedTargets?.has(target);
  const [showScrollIndicator, setShowScrollIndicator] = useState(false);

  const { data: lastMonthDaily, error: timeseriesError } = useTimeseries(
    ticker,
    monthAgo,
    endOfToday,
    SupportedResolutions.DAILY
  );

  useEffect(() => {
    if (
      (lastMonthDaily &&
        Object.prototype.hasOwnProperty.call(lastMonthDaily, "error") &&
        typeof window !== "undefined") ||
      rateError !== undefined
    ) {
      router.replace(`/404`);
    }
  }, [rateError, lastMonthDaily, router]);

  const metadata = latestRate && projectMeta[latestRate.project];
  // Share a chart subscription object between this wrapper and the internals.
  // The wrapper will push data from subscriptions while the chart internals subscribe to it.
  const chartSubRef = useMemo(() => new ChartSubscriptions(), []);

  useEffect(() => {
    if (latestRate && latestRate.apyBase !== null) {
      const ts = new Date().getTime();
      const rateTick: [number, number] = [ts, latestRate.apyBase];
      chartSubRef.newRateTick(rateTick);
      if (latestRate.tvlUsd !== null) {
        const mktCapTick: [number, number] = [ts, latestRate.tvlUsd];
        chartSubRef.newMktCapTick(mktCapTick);
      }
    }
  }, [latestRate, chartSubRef]);

  function onIntersect(entries: IntersectionObserverEntry[]) {
    entries.forEach((entry) => {
      setShowScrollIndicator(!entry.isIntersecting && entry.boundingClientRect.bottom > window.scrollY);
    });
  }

  useEffect(() => {
    if (
      positions &&
      !positionObserver &&
      typeof window !== "undefined" &&
      typeof IntersectionObserver !== "undefined"
    ) {
      positionObserver = new IntersectionObserver(onIntersect, {
        root: null,
        rootMargin: "0px",
        threshold: 1.0,
      });
      const posHeader = document.querySelector("#positions");
      if (!posHeader) return;
      positionObserver.observe(posHeader);
    }

    return () => {
      positionObserver?.disconnect();
      positionObserver = null;
    };
  }, [positions]);

  const [timeframe, setTimeframe] = useState<typeof timeframes[number]["text"]>("1m");

  const bpi = useBreakpointIndex();
  const exportRates = useRatesExporter(ticker);
  const tickerMetadata = getTickerMetadata(ticker);
  const tickerHasMetadata = tickerMetadata !== undefined;
  const heading = tickerHasMetadata
    ? `${tickerMetadata.title} ${latestRate?.underlyingSymbol ? "– " + latestRate?.underlyingSymbol : ""}`
    : latestRate
    ? ticker
    : "";

  const { theme } = useThemeUI();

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
    <ErrorBoundary>
      <PrimaryLayout
        pageBackground={theme?.rawColors?.gradientBackground as string | undefined}
        sx={{
          pt: [3, 4],
          width: "100%",
          maxWidth: "90%",
          mx: "auto",
        }}
      >
        <Head>
          <title>Rates · {latestRate !== undefined ? ticker : ""}</title>
        </Head>

        <Box sx={{ animation: `${fadeIn} 350ms ease` }}>
          <Flex
            sx={{
              flexDirection: ["column", "column", "column", "row"],
              width: "100%",
            }}
          >
            <Box sx={{ flexGrow: 1 }}>
              <Flex sx={{ fontSize: 0, mb: 3 }}>
                <Link passHref href={`/${getNetwork()}/rates`}>
                  <InternalLink sx={{ textDecoration: "none", color: "mutedNeutral" }}>Rates</InternalLink>
                </Link>
                <Box sx={{ mx: 2 }}>/</Box>
                {latestRate ? heading : rateError ? "" : <Skeleton width={60} />}
              </Flex>
              <Flex sx={{ mb: 3 }}>
                <Flex
                  sx={{
                    alignItems: "center",
                    "&:hover > .add-token":
                      userAccount?.name === "metaMask" && isSupported
                        ? {
                            visibility: "visible",
                            opacity: 1,
                          }
                        : {},
                  }}
                >
                  <TokenIcon
                    protocol={tickerMetadata?.icon}
                    token={getTargetUnderlying(ticker) ?? ""}
                    scale={3.2}
                    sx={{ mr: 3, mt: -2 }}
                  />
                  <Heading as="h4" sx={{ fontWeight: "body", fontSize: [3, 4, 5], cursor: "default" }}>
                    {latestRate
                      ? tickerHasMetadata
                        ? `[${formatTargetSymbol(target)}] ${heading}`
                        : heading
                      : rateIsPending
                      ? ""
                      : `[${formatTargetSymbol(target)}]`}
                  </Heading>
                  <Text
                    className="add-token"
                    onClick={() => addTokenToWallet(target)}
                    sx={{
                      fontSize: [0, 1],
                      color: "primary",
                      px: [2, 3],
                      py: 2,
                      transition: "opacity 0.1s ease-in",
                      cursor: "pointer",
                      visibility: "hidden",
                      opacity: 0,
                    }}
                  >
                    Add Token
                  </Text>
                </Flex>
              </Flex>

              {rateError ? null : (
                <ErrorBoundary>
                  <ProtocolStatsSection rate={latestRate} />
                </ErrorBoundary>
              )}

              <Flex
                sx={{
                  flex: "1 1 100%",
                  flexDirection: ["column", "column", "column", "row"],
                  position: "relative",
                  mx: (theme) => (theme.space ? [`-${theme.space[3]}`, 0] : "0.0rem"),
                  mt: 3,
                  mb: 3,
                }}
              >
                <Box sx={{ width: "100%", height: "70rem" }}>
                  <Flex
                    sx={{
                      variant: "tab.group",
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: ["flex-start", "center"],
                    }}
                  >
                    {bpi > 2 ? (
                      <Flex sx={{ fontSize: 2, fontWeight: "normal" }}>
                        <Text sx={{ variant: "links.primary" }} onClick={() => exportRates("CSV")}>
                          CSV
                        </Text>
                        {","}&nbsp;
                        <Text sx={{ variant: "links.primary" }} onClick={() => exportRates("JSON")}>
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
                  {/* FIXME(Josh): to be resolved when we have DeFi Llama data coming in from ense-finance/sense-portal/pull/440 */}
                  {true ? (
                    <Flex sx={{ justifyContent: "center", alignItems: "center", mt: 6 }}>
                      <Text sx={{ color: "mutedNeutral", textTransform: "uppercase", fontSize: 3 }}>
                        Chart temporarily unavailable
                      </Text>
                    </Flex>
                  ) : (
                    <ErrorBoundary>
                      <TVChartContainer
                        subNotifier={chartSubRef}
                        symbol={ticker as string}
                        timeframe={timeframe}
                        underlying={latestRate?.underlyingSymbol}
                        noMktCap={!latestRate?.tvlUsd}
                      />
                    </ErrorBoundary>
                  )}
                </Box>
                {isSupported && (
                  <ErrorBoundary>
                    <TradeForm
                      target={target}
                      defaultTradeType={defaultTradeType}
                      defaultMaturity={defaultMaturity}
                      sx={{
                        maxWidth: ["unset", "unset", "unset", "40rem"],
                        ml: [0, 0, 0, "8rem"],
                        mt: [6, 6, 6, 0],
                      }}
                    />
                  </ErrorBoundary>
                )}
                {positions && positions.length > 0 && bpi > 2 && (
                  <Flex
                    py={3}
                    pl={3}
                    pr={4}
                    sx={{
                      position: "fixed",
                      backgroundColor: "background",
                      boxShadow: "lightPrimary",
                      borderRadius: "medium",
                      color: "primary",
                      bottom: 0,
                      right: "40%",
                      transition: "opacity 0.2s, transform 0.2s",
                      opacity: showScrollIndicator ? 1 : 0,
                      transform: showScrollIndicator ? "translateY(-2rem)" : "unset",
                    }}
                  >
                    <Link passHref href={`${getRatesDetailPath(ticker)}#positions`}>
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
              </Flex>
            </Box>
          </Flex>

          {(isSupported || (positions && positions.length > 0)) && (
            <Flex sx={{ flexDirection: "column" }}>
              <Box>
                <Flex
                  sx={{
                    margin: "auto",
                    mt: 3,
                    mb: 3,
                    width: "100%",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <Heading id="positions">Your Positions</Heading>
                  <Link passHref href={`/${getNetwork()}/`}>
                    <InternalLink
                      sx={{ display: "inline-flex", width: "fit-content", cursor: "pointer", color: "text" }}
                      variant="nostyle"
                    >
                      View all
                      <ArrowRightIcon />
                    </InternalLink>
                  </Link>
                </Flex>
                {isWalletConnected ? (
                  <PositionsSection positions={positions} />
                ) : (
                  <p>Connect a wallet to see your positions</p>
                )}
              </Box>
            </Flex>
          )}
          {metadata ? (
            <Heading sx={{ mt: metadata ? [6, 6, 6, 7] : 5 }}>About {latestRate.project}</Heading>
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
    </ErrorBoundary>
  );
}
