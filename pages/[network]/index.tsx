/** @jsxImportSource theme-ui */
import { useMemo, ReactNode, useState, useEffect } from "react";
import {
  Box,
  Grid,
  Flex,
  Heading,
  Text,
  Switch,
  Spinner,
  Link as ThemeUILink,
  Label,
  ThemeUIStyleObject,
  useThemeUI,
} from "theme-ui";
import BigNumber from "bignumber.js";
import Head from "next/head";
import Link from "next/link";
import Skeleton from "react-loading-skeleton";
import { motion, AnimatePresence } from "framer-motion";
import { useBreakpointIndex } from "@theme-ui/match-media";

import PrimaryLayout from "@/components/Layouts/Primary";
import { usePortfolio } from "@/lib/hooks";
import useAccountsStore from "@/stores/accounts";
import PositionsSection from "@/components/portfolio/PositionsSection";
import { Portfolio, Position } from "@/types/models";
import { bigNumberKFormat } from "@/lib/utils";
import { getNetwork } from "@/lib/network";
import Icon from "@/components/Icon";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import useStickyState from "@/lib/hooks/useStickyState";
import { SHOW_USECASES_KEY } from "@/lib/constants";
import SeriesTable from "@/components/portfolio/SeriesTables";
import * as Radio from "@/components/RadioGroup";
import { useRouter } from "next/router";

interface SummaryCardProps {
  name: string;
  title?: string;
  subtitle: string;
  href?: string;
  sx?: ThemeUIStyleObject;
}

function formatSummaryValue(value?: BigNumber): string | undefined {
  if (!value) return undefined;

  return value.isNaN() ? "Not available" : `$${bigNumberKFormat(value)}`;
}

function SummaryCard({ name, subtitle, title, href, ...props }: SummaryCardProps) {
  return (
    <Flex
      sx={{ flexDirection: "column", px: 3, py: 2, maxWidth: ["unset", "25rem"], width: "100%" }}
      {...props}
    >
      <Text variant="caps" sx={{ color: "neutral" }}>
        {name}
      </Text>
      <Box sx={{ mt: 2, fontWeight: "bold" }}>
        {title ? (
          href ? (
            <Link href={href} passHref>
              <ThemeUILink
                sx={{
                  variant: "links.nostyle",
                  display: "flex",
                  fontSize: 1,
                  color: "primary",
                  alignItems: "center",
                  "&:hover": {
                    color: "mutedPrimary",
                  },
                }}
              >
                <Text sx={{ color: "primary" }}>{title}</Text>
                <Icon name="arrowRight" sx={{ ml: 2, strokeWidth: "0.1", pb: "0.2rem" }} />
              </ThemeUILink>
            </Link>
          ) : (
            <Text data-testid="portfolio-summary-text">{title}</Text>
          )
        ) : (
          <Skeleton width={100} />
        )}
      </Box>
      <Text sx={{ mt: 2, fontSize: "1.3rem", color: "mutedNeutral" }}>{subtitle}</Text>
    </Flex>
  );
}

interface PortfolioSummary {
  pt: BigNumber;
  yt: BigNumber;
  lpshare: BigNumber;
}

const defaultSummary: PortfolioSummary = {
  pt: new BigNumber(0),
  yt: new BigNumber(0),
  lpshare: new BigNumber(0),
};

function summarize<P extends Position>(positions: P[]): BigNumber {
  return positions.reduce(
    (acc, p) => acc.plus(p.position.times(p.underlyingPriceUSD ?? new BigNumber(NaN))),
    new BigNumber(0)
  );
}

function getPortfolioSummary(portfolio?: Portfolio): PortfolioSummary {
  if (!portfolio) return defaultSummary;

  return {
    pt: summarize(portfolio.pt),
    yt: summarize(portfolio.yt),
    // RLV positions are considered lpshare positions
    lpshare: summarize(portfolio.lpshare).plus(summarize(portfolio.rlv)),
  };
}

function UseCase({
  header,
  body,
  href,
  icon,
}: {
  header: string;
  body: string;
  href: string;
  icon: ReactNode;
}): JSX.Element {
  return (
    <Flex sx={{ flexDirection: "column", maxWidth: ["unset", "unset", "35rem"] }}>
      <Flex sx={{ alignItems: "center" }}>
        {icon}
        <Text as="h2" sx={{ fontSize: "2.0rem", fontWeight: "light", ml: 3 }}>
          {header}
        </Text>
      </Flex>

      <Text sx={{ fontSize: 1, color: "neutral", mt: 3, flexGrow: 1 }}>{body}</Text>
      <Link href={href} passHref>
        <ThemeUILink
          sx={{
            variant: "links.nostyle",
            display: "flex",
            fontSize: 1,
            mt: 2,
            color: "primary",
            alignItems: "center",
            alignSelf: "end",
            "&:hover": {
              color: "mutedPrimary",
            },
          }}
        >
          View all
          <Icon name="arrowRight" sx={{ ml: 2, strokeWidth: "0.1" }} />
        </ThemeUILink>
      </Link>
    </Flex>
  );
}

export default function Home(): JSX.Element {
  const bpi = useBreakpointIndex();
  const router = useRouter();
  const { theme } = useThemeUI();
  const userAddress = useAccountsStore((state) => state.currentAccount?.address);
  const { portfolio } = usePortfolio(userAddress);
  const summary = useMemo(() => getPortfolioSummary(portfolio), [portfolio]);
  const [showUseCases, setShowUseCases] = useStickyState(true, SHOW_USECASES_KEY);
  function handleUseCasesToggle() {
    setShowUseCases(!showUseCases);
  }
  const hasSeries = portfolio && (portfolio.activeSeries.length > 0 || portfolio.settledSeries.length > 0);
  const [selected, setSelected] = useState<"positions" | "series">("positions");
  const handleSelectedChanged = (newState) => setSelected(newState);

  useEffect(() => {
    if (!portfolio) return;
    if (!hasSeries) setSelected("positions");
  }, [portfolio, hasSeries]);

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
      <PrimaryLayout pageBackground={theme?.rawColors?.gradientBackground as string | undefined}>
        <Head>
          <title>Portfolio</title>
        </Head>
        <AnimatePresence initial={false}>
          {showUseCases && (
            <ErrorBoundary>
              <motion.div
                initial={{ opacity: 0, maxHeight: 0 }}
                animate={{ opacity: 1, maxHeight: bpi > 1 ? 500 : 700 }}
                exit={{ opacity: 0, maxHeight: 0 }}
                transition={{ type: "tween", ease: "linear", duration: 0.2 }}
                sx={{
                  overflow: "hidden",
                  boxSizing: "border-box",
                  boxShadow: "tableRow",
                }}
                aria-hidden={!showUseCases}
              >
                <div
                  sx={{
                    px: [4, 7],
                    py: [3, 5],
                  }}
                >
                  <Flex sx={{ justifyContent: "space-between", alignItems: "center" }}>
                    <Heading
                      sx={{
                        fontSize: [5, 5, 7],
                        color: "text",
                        fontWeight: "normal",
                      }}
                    >
                      Welcome to Sense!
                    </Heading>
                  </Flex>
                  <Grid
                    sx={{
                      mt: [4, 5],
                      px: [0, 0, 0, 4],
                      gridTemplateColumns: ["1fr", "1fr", "repeat(3, 1fr)"],
                      gap: [3, 3, 6],
                      justifyItems: "center",
                    }}
                  >
                    <UseCase
                      header="Trade Yields"
                      icon={
                        <svg
                          width="40"
                          height="40"
                          viewBox="0 0 40 40"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                          sx={{ color: "primary" }}
                        >
                          <path
                            fillRule="evenodd"
                            clipRule="evenodd"
                            d="M9.85692 8.3333H29.8503C33.1486 8.3333 35.8336 10.9716 35.8336 14.215V18.3333C35.8336 19.255 35.0886 20 34.1669 20C33.2453 20 32.5003 19.255 32.5003 18.3333V14.215C32.5003 12.8116 31.3119 11.6666 29.8503 11.6666H9.85692L12.0119 13.8216C12.6619 14.4733 12.6619 15.5266 12.0119 16.1783C11.6869 16.5033 11.2603 16.6666 10.8336 16.6666C10.4069 16.6666 9.98025 16.5033 9.65525 16.1783L4.65525 11.1783C4.00359 10.5266 4.00359 9.4733 4.65525 8.82164L9.65525 3.82164C10.3053 3.16997 11.3603 3.16997 12.0119 3.82164C12.6619 4.4733 12.6619 5.52664 12.0119 6.1783L9.85692 8.3333ZM27.9883 23.8216C28.6399 23.17 29.6933 23.17 30.3449 23.8216L35.3449 28.8216C35.9966 29.4733 35.9966 30.5266 35.3449 31.1783L30.3449 36.1783C30.0199 36.5033 29.5933 36.6666 29.1666 36.6666C28.7399 36.6666 28.3133 36.5033 27.9883 36.1783C27.3366 35.5266 27.3366 34.4733 27.9883 33.8216L30.1433 31.6666H10.1499C6.84992 31.6666 4.16659 29.0283 4.16659 25.785V21.6666C4.16659 20.745 4.91325 20 5.83325 20C6.75325 20 7.49992 20.745 7.49992 21.6666V25.785C7.49992 27.19 8.68825 28.3333 10.1499 28.3333H30.1433L27.9883 26.1783C27.3366 25.5266 27.3366 24.4733 27.9883 23.8216Z"
                            fill="currentColor"
                          />
                        </svg>
                      }
                      body="Take capital efficient long/short bets on future yields. Buy YTs to go long, and PTs to go short. Exit anytime."
                      href={`/${getNetwork()}/rates`}
                    />
                    <UseCase
                      header="Earn a Fixed Rate"
                      icon={
                        <svg
                          width="40"
                          height="40"
                          viewBox="0 0 40 40"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                          sx={{ color: "primary" }}
                        >
                          <path
                            fillRule="evenodd"
                            clipRule="evenodd"
                            d="M20 6.91083L8.33333 13.4742V13.7158C8.33333 21.6158 12.61 28.9308 19.4967 32.8058L20 33.0892L20.5033 32.8058C27.39 28.9308 31.6667 21.6158 31.6667 13.7158V13.4742L20 6.91083ZM20 36.4175C19.435 36.4175 18.87 36.2775 18.3683 35.9942L17.8633 35.7092C9.92833 31.2475 5 22.8192 5 13.7158V13.4742C5 12.2758 5.65 11.1625 6.69667 10.5708L18.3667 4.0075C19.375 3.44083 20.6267 3.43917 21.6317 4.00583L33.3 10.5692C34.35 11.1625 35 12.2758 35 13.4742V13.7158C35 22.8192 30.0717 31.2475 22.1367 35.7092L21.6333 35.9925C21.13 36.2758 20.565 36.4175 20 36.4175V36.4175Z"
                            fill="currentColor"
                          />
                        </svg>
                      }
                      body="Protect yourself from interest rate volatility. Buy and hold PTs to maturity to earn a fixed APY. Exit anytime."
                      href={`/${getNetwork()}/fixed`}
                    />
                    <UseCase
                      header="Add Liquidity to a Space Pool"
                      icon={
                        <svg
                          width="40"
                          height="40"
                          viewBox="0 0 40 40"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                          sx={{ color: "primary" }}
                        >
                          <path
                            fillRule="evenodd"
                            clipRule="evenodd"
                            d="M34.987 11.6049C34.9837 11.4849 34.9487 11.3715 34.917 11.2565C34.892 11.1599 34.8803 11.0615 34.8387 10.9732C34.8003 10.8865 34.7353 10.8165 34.6787 10.7365C34.6087 10.6349 34.5453 10.5332 34.4553 10.4499C34.4403 10.4349 34.4337 10.4149 34.417 10.4015C34.357 10.3499 34.2837 10.3315 34.2187 10.2899C34.1187 10.2249 34.0203 10.1582 33.907 10.1149C33.7953 10.0749 33.6853 10.0649 33.5703 10.0482C33.4903 10.0365 33.4187 9.99988 33.3337 9.99988H25.0003C24.0787 9.99988 23.3337 10.7465 23.3337 11.6665C23.3337 12.5865 24.0787 13.3332 25.0003 13.3332H29.7103L22.9837 21.1799L15.857 16.9049C15.152 16.4782 14.2453 16.6349 13.7187 17.2665L5.38534 27.2665C4.797 27.9732 4.892 29.0249 5.59867 29.6132C5.912 29.8732 6.28867 29.9999 6.66534 29.9999C7.14367 29.9999 7.617 29.7965 7.947 29.3999L15.367 20.4965L22.4753 24.7632C23.1737 25.1815 24.0703 25.0349 24.5987 24.4182L31.667 16.1715V19.9999C31.667 20.9199 32.412 21.6665 33.3337 21.6665C34.2553 21.6665 35.0003 20.9199 35.0003 19.9999V11.6665C35.0003 11.6449 34.9887 11.6265 34.987 11.6049"
                            fill="currentColor"
                          />
                        </svg>
                      }
                      body="Boost variable yields with trading fees. Provide liquidity to the Space AMM. Exit anytime."
                      href={`/${getNetwork()}/pool`}
                    />
                  </Grid>
                </div>
              </motion.div>
            </ErrorBoundary>
          )}
        </AnimatePresence>
        <div sx={{ px: [2, 4, 7] }}>
          <Box
            sx={{
              maxWidth: "150rem",
              width: "100%",
              mx: "auto",
              px: [2, 4, 7],
              mt: 8,
            }}
          >
            <ErrorBoundary>
              <Grid
                sx={{
                  gridGap: [3, 5],
                  gridTemplateColumns: ["1fr", "1fr 1fr", "1fr 1fr", "repeat(4, 1fr)"],
                }}
              >
                <SummaryCard
                  sx={{ variant: "cards.primary", border: 0, p: 0, px: 3, py: 2 }}
                  name="Portfolio"
                  subtitle={userAddress ? "Total value in Sense" : "Your portfolio summary will appear here"}
                  title={
                    userAddress
                      ? formatSummaryValue(summary?.yt.plus(summary?.pt).plus(summary?.lpshare))
                      : "Connect wallet"
                  }
                ></SummaryCard>
                <SummaryCard
                  name="Yield Tokens"
                  subtitle={
                    userAddress
                      ? "Total value of Yield Token Positions"
                      : "Your total Yield Tokens balance will appear here"
                  }
                  title={userAddress ? formatSummaryValue(summary?.yt) : "Trade Yields"}
                  href={userAddress ? undefined : `/${getNetwork()}/rates`}
                ></SummaryCard>
                <SummaryCard
                  name="Principal Tokens"
                  subtitle={
                    userAddress
                      ? "Total value of Principal Token Positions"
                      : "Your total Principal Tokens balance will appear here"
                  }
                  title={userAddress ? formatSummaryValue(summary?.pt) : "Fix Rate"}
                  href={userAddress ? undefined : `/${getNetwork()}/fixed`}
                ></SummaryCard>
                <SummaryCard
                  name="LP Shares"
                  subtitle={
                    userAddress
                      ? "Total value of LP Shares"
                      : "Your total Space LP Shares balance will appear here"
                  }
                  title={userAddress ? formatSummaryValue(summary?.lpshare) : "Add Liquidity"}
                  href={userAddress ? undefined : `/${getNetwork()}/pool`}
                ></SummaryCard>
              </Grid>
            </ErrorBoundary>
            <Flex sx={{ alignItems: "center", mt: 8, mb: 5, justifyContent: "space-between" }}>
              <AnimatePresence initial={false}>
                {!hasSeries && (
                  <motion.div
                    initial={{ opacity: 0, position: "absolute", transform: "translateX(-1.2rem)" }}
                    animate={{ opacity: 1, transform: "translateX(0rem)" }}
                    exit={{ opacity: 0, position: "absolute", transform: "translateX(-1.2rem)" }}
                    transition={{ duration: 0.3, ease: "easeInOut" }}
                  >
                    <Text as="h1" sx={{ fontSize: 3, fontWeight: "semiBold" }}>
                      Your Positions
                    </Text>
                  </motion.div>
                )}
              </AnimatePresence>
              <AnimatePresence>
                {hasSeries && (
                  <motion.div
                    initial={{ opacity: 0, transform: "translateX(1.2rem)" }}
                    animate={{ opacity: 1, transform: "translateX(0rem)" }}
                    exit={{ opacity: 0, position: "absolute", transform: "translateX(1.2rem)" }}
                    transition={{ duration: 0.3, delay: 0.3, ease: "easeInOut" }}
                    aria-hidden={!hasSeries}
                  >
                    <Radio.Root
                      value={selected}
                      onValueChange={handleSelectedChanged}
                      defaultValue={"positions"}
                      aria-label="select position kind"
                      sx={{ variant: "tab.group", borderBottom: "none" }}
                    >
                      <Radio.Item
                        value="positions"
                        selected={selected === "positions"}
                        sx={{ variant: "radio.large" }}
                      >
                        Your Positions
                      </Radio.Item>
                      <Radio.Item
                        value="series"
                        selected={selected === "series"}
                        sx={{
                          variant: "radio.large",
                        }}
                        disabled={!hasSeries}
                      >
                        Your Series
                      </Radio.Item>
                    </Radio.Root>
                  </motion.div>
                )}
              </AnimatePresence>
              <Flex sx={{ flexGrow: 1, justifyContent: "flex-end" }}>
                <Flex sx={{ alignItems: "center" }}>
                  <div>
                    <Switch
                      id="show-use-cases"
                      variant="small"
                      checked={showUseCases}
                      onChange={handleUseCasesToggle}
                    />
                  </div>
                  <Label htmlFor="show-use-cases" sx={{ fontSize: 1 }}>
                    Use cases
                  </Label>
                </Flex>
              </Flex>
            </Flex>
            {userAddress ? (
              selected === "positions" ? (
                <PositionsSection portfolio={portfolio} showName />
              ) : (
                <SeriesTable
                  activeSeries={portfolio?.activeSeries}
                  settledSeries={portfolio?.settledSeries}
                />
              )
            ) : (
              <Flex sx={{ m: 5, justifyContent: "center", px: [2, 4, 7] }}>
                Connect your wallet to get started
              </Flex>
            )}
          </Box>
        </div>
      </PrimaryLayout>
    </ErrorBoundary>
  );
}
