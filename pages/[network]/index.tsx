/** @jsxImportSource theme-ui */
import { useState, useEffect } from "react";
import { Box, Grid, Flex, Heading, Text, Switch, Link, Label, ThemeUICSSObject } from "theme-ui";
import BigNumber from "bignumber.js";
import Head from "next/head";
import Skeleton from "react-loading-skeleton";
import { motion, AnimatePresence } from "framer-motion";
import { useBreakpointIndex } from "@theme-ui/match-media";

import PrimaryLayout from "@/components/Layouts/Primary";
import { usePositions } from "@/lib/hooks";
import useAccountsStore from "@/stores/accounts";
import PositionsSection from "@/components/portfolio/PositionsSection";
import { Position } from "@/types/models";
import { backendApi } from "@/lib/api";
import { bigNumberKFormat } from "@/lib/utils";
import { getNetwork } from "@/lib/network";
import Icon from "@/components/Icon";
import useStickyState from "@/lib/hooks/useStickyState";
import { SHOW_USECASES_KEY } from "@/lib/constants";

function SummaryCard({
  name,
  subtitle,
  value,
  ...props
}: {
  name: string;
  subtitle: string;
  value?: BigNumber;
  sx?: ThemeUICSSObject;
}) {
  return (
    <Flex
      sx={{ flexDirection: "column", px: 3, py: 2, maxWidth: ["unset", "25rem"], width: "100%" }}
      {...props}
    >
      <Text variant="caps" sx={{ color: "neutral" }}>
        {name}
      </Text>
      <Box sx={{ mt: 2, fontWeight: "bold" }}>
        {value ? value.isNaN() ? "Not available" : `$${bigNumberKFormat(value)}` : <Skeleton width={100} />}
      </Box>
      <Text sx={{ fontSize: "1.3rem", color: "mutedNeutral" }}>{subtitle}</Text>
    </Flex>
  );
}

interface PortfolioSummary {
  pt: BigNumber;
  yt: BigNumber;
  lpshare: BigNumber;
}

async function getPortfolioSummary(positions: Position[]): Promise<PortfolioSummary> {
  const prices = await backendApi.getLatestPrices(positions.map((p) => p.series.underlyingName));
  const summary = positions.reduce(
    (acc, position) => {
      const price = prices[position.series.underlyingName];
      if (!price || acc[position.kind].isNaN()) {
        acc[position.kind] = new BigNumber(NaN);
      } else {
        acc[position.kind] = acc[position.kind].plus(position.position.times(price));
      }
      return acc;
    },
    { pt: new BigNumber(0), yt: new BigNumber(0), lpshare: new BigNumber(0) }
  );
  return summary;
}

function UseCase({
  header,
  body,
  href,
  bgRotation,
}: {
  header: string;
  body: string;
  href: string;
  bgRotation: number;
}): JSX.Element {
  return (
    <Flex sx={{ flexDirection: "column", maxWidth: ["unset", "unset", "35rem"] }}>
      <Flex sx={{ alignItems: "center" }}>
        <div
          sx={{
            width: "4rem",
            height: "4rem",
            background: (theme) => theme.colors?.bannerBackground,
            borderRadius: "circle",
            transform: `rotate(${bgRotation}deg)`,
            flexShrink: 0,
          }}
        />
        <Text as="h2" sx={{ fontSize: "2.0rem", fontWeight: "light", ml: 3 }}>
          {header}
        </Text>
      </Flex>

      <Text sx={{ fontSize: 1, color: "neutral", mt: 3, flexGrow: 1 }}>{body}</Text>
      <Link
        href={href}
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
      </Link>
    </Flex>
  );
}

export default function Home(): JSX.Element {
  const bpi = useBreakpointIndex();
  const account = useAccountsStore((state) => state.currentAccount);
  const { positions } = usePositions(account);
  const [summary, setSummary] = useState<PortfolioSummary | undefined>();
  const [showUseCases, setShowUseCases] = useStickyState(false, SHOW_USECASES_KEY);

  function handleUseCasesToggle() {
    setShowUseCases(!showUseCases);
  }

  useEffect(() => {
    if (!positions) return;
    getPortfolioSummary(positions).then((summary) => {
      setSummary(summary);
    });
  }, [JSON.stringify(positions)]);

  return (
    <PrimaryLayout>
      <Head>
        <title>Portfolio</title>
      </Head>
      <div sx={{ mt: [-4, -5] }}>
        <AnimatePresence initial={false}>
          {showUseCases && (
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
                    header="Explore and Trade Yields"
                    bgRotation={0}
                    body="Explore the universe of DeFi yields and take capital efficient long/short bets on future rates. Buy Yield Tokens to go long and Principal Tokens to go short the future implied APY."
                    href={`/${getNetwork()}/rates`}
                  />
                  <UseCase
                    header="Earn a Fixed Rate"
                    bgRotation={180}
                    body="Protect yourself from variable lending rates. Buy and hold Principal Tokens to earn a fixed APY."
                    href={`/${getNetwork()}/fixed`}
                  />
                  <UseCase
                    header="Add Liquidity to a Space Pool"
                    bgRotation={140}
                    body="Earn a variable APY from the on-chain fixed-income market by depositing liquidity on the Sense Space AMM."
                    href={`/${getNetwork()}/pool`}
                  />
                </Grid>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <div sx={{ px: [2, 4, 7] }}>
          <Box
            sx={{
              maxWidth: "150rem",
              width: "100%",
              mx: "auto",
              px: [2, 4, 7],
              mt: 5,
            }}
          >
            <Grid
              sx={{
                gridGap: [3, 5],
                gridTemplateColumns: ["1fr", "1fr 1fr", "1fr 1fr", "repeat(4, 1fr)"],
              }}
            >
              <SummaryCard
                sx={{ variant: "cards.primary", border: 0, p: 0, px: 3, py: 2 }}
                name="Portfolio"
                subtitle="Total value in Sense"
                value={account ? summary?.yt.plus(summary?.pt).plus(summary?.lpshare) : new BigNumber(0)}
              ></SummaryCard>
              <SummaryCard
                name="Principal Tokens"
                subtitle="Total value of Principal Token Positions"
                value={account ? summary?.pt : new BigNumber(0)}
              ></SummaryCard>
              <SummaryCard
                name="Yield Tokens"
                subtitle="Total value of Yield Token Positions"
                value={account ? summary?.yt : new BigNumber(0)}
              ></SummaryCard>
              <SummaryCard
                name="LP Shares"
                subtitle="Total value of LP Shares"
                value={account ? summary?.lpshare : new BigNumber(0)}
              ></SummaryCard>
            </Grid>

            <Flex sx={{ alignItems: "center", mt: 6, mb: 5 }}>
              <Heading
                sx={{
                  textAlign: ["center", "center", "left"],
                  fontSize: [5, 6],
                  fontWeight: "normal",
                  color: "text",
                  flexGrow: 1,
                }}
              >
                Your Positions
              </Heading>
              <Flex
                sx={{
                  alignItems: "center",
                  opacity: showUseCases ? 0 : 1,
                  transition: !showUseCases && "opacity 0.2s",
                }}
                aria-hidden={showUseCases}
              >
                <div>
                  <Switch
                    id="use-cases"
                    variant="small"
                    checked={showUseCases}
                    onChange={handleUseCasesToggle}
                  />
                </div>
                <Label htmlFor="use-cases" sx={{ fontSize: 1 }}>
                  Use cases
                </Label>
              </Flex>
            </Flex>

            {account ? (
              <PositionsSection positions={positions} showName />
            ) : (
              <Flex sx={{ m: 5, justifyContent: "center", px: [2, 4, 7] }}>
                Connect your wallet to get started
              </Flex>
            )}
          </Box>
        </div>
      </div>
    </PrimaryLayout>
  );
}
