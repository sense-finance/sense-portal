/** @jsxImportSource theme-ui */
import { useState, useEffect } from "react";
import { Box, Grid, Flex, Heading, Text, Switch, Link, Label, ThemeUICSSObject } from "theme-ui";
import BigNumber from "bignumber.js";
import Head from "next/head";

import PrimaryLayout from "@/components/Layouts/Primary";
import { usePositions } from "@/lib/hooks";
import useAccountsStore from "@/stores/accounts";
import PositionsSection from "@/components/portfolio/PositionsSection";
import { Position } from "@/types/models";
import { backendApi } from "@/lib/api";
import { bigNumberKFormat } from "@/lib/utils";
import Skeleton from "react-loading-skeleton";
import { getNetwork } from "@/lib/network";
import Icon from "@/components/Icon";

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
  zero: BigNumber;
  claim: BigNumber;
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
    { zero: new BigNumber(0), claim: new BigNumber(0), lpshare: new BigNumber(0) }
  );
  return summary;
}

const HIDE_USECASES_KEY = "sense.hide_usecases";

function UseCase({
  header,
  body,
  href,
  iconBackground,
}: {
  header: string;
  body: string;
  href: string;
  iconBackground: string;
}): JSX.Element {
  return (
    <Flex sx={{ flexDirection: "column", maxWidth: ["unset", "unset", "35rem"] }}>
      <Flex sx={{ alignItems: "center" }}>
        <div
          sx={{
            width: "4rem",
            height: "4rem",
            background: iconBackground,
            borderRadius: "9999px",
            flexShrink: 0,
          }}
        />
        <Text as="h2" sx={{ fontSize: "2.0rem", fontWeight: "normal", ml: 3 }}>
          {header}
        </Text>
      </Flex>

      <Text sx={{ fontSize: 1, color: "headerGray", mt: 3, flexGrow: 1 }}>{body}</Text>
      <Link href={href}>
        <Flex
          sx={{
            fontSize: 1,
            cursor: "pointer",
            color: "primary",
            alignItems: "center",
            mt: 2,
            justifyContent: "end",
          }}
        >
          View all
          <Icon name="arrowRight" sx={{ ml: 2, strokeWidth: "0.1" }} />
        </Flex>
      </Link>
    </Flex>
  );
}

export default function Portfolio(): JSX.Element {
  const account = useAccountsStore((state) => state.currentAccount);
  const { positions } = usePositions(account);
  const [hideUsecases, setHideUsecases] = useState(
    typeof window !== "undefined" && window.localStorage.getItem(HIDE_USECASES_KEY) !== "true"
  );

  function onUseCasesToggle() {
    if (typeof window === "undefined") return;
    if (window.localStorage.getItem(HIDE_USECASES_KEY) === "true") {
      window.localStorage.removeItem(HIDE_USECASES_KEY);
    } else {
      window.localStorage.setItem(HIDE_USECASES_KEY, "true");
    }
    setHideUsecases(window.localStorage.getItem(HIDE_USECASES_KEY) !== "true");
  }

  const [summary, setSummary] = useState<PortfolioSummary | undefined>();

  useEffect(() => {
    if (!positions) return;
    getPortfolioSummary(positions).then((summary) => {
      setSummary(summary);
    });
  }, [JSON.stringify(positions)]);

  return (
    <PrimaryLayout sx={{ px: [0, 2, 4, 7] }}>
      <Head>
        <title>Portfolio</title>
      </Head>
      {account ? (
        <div sx={{ mt: [-4, -5] }}>
          <Box
            sx={{
              opacity: hideUsecases ? 0 : 1,
              maxHeight: hideUsecases ? 0 : [700, 700, 500, 400],
              transition: hideUsecases
                ? "opacity 0.2s, max-height 0.2s 0.2s"
                : "opacity 0.2s 0.2s, max-height 0.2s",
              overflow: "hidden",
              boxSizing: "border-box",
            }}
            aria-hidden={hideUsecases}
          >
            <div
              sx={{
                background: "white",
                px: [4, 7],
                py: [3, 5],
                boxShadow: "tableRow",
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
                      id="use-cases"
                      variant="small"
                      checked={!hideUsecases}
                      onChange={onUseCasesToggle}
                    />
                  </div>
                  <Label htmlFor="use-cases" sx={{ fontSize: 1 }}>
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
                  iconBackground="linear-gradient(171.99deg, rgba(137, 196, 253, 0.2) 28.41%, rgba(255, 255, 255, 0.2) 55.2%, #F6E9F3 86.2%), #FFFFFF"
                  body="Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis."
                  href={`/${getNetwork()}/rates`}
                />
                <UseCase
                  header="Earn a Fixed Rate"
                  iconBackground="linear-gradient(352deg, rgba(137, 196, 253, 0.2) 28.41%, rgba(255, 255, 255, 0.2) 55.2%, #F6E9F3 86.2%), linear-gradient(0deg, #FFFFFF, #FFFFFF)"
                  body="Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis."
                  href={`/${getNetwork()}/fixed`}
                />
                <UseCase
                  header="Add Liquidity to a Space Pool"
                  iconBackground="linear-gradient(123.04deg, rgba(137, 196, 253, 0.2) 55.48%, rgba(255, 255, 255, 0.2) 69.17%, #F6E9F3 85%), #FFFFFF"
                  body="Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis."
                  href={`/${getNetwork()}/pool]`}
                />
              </Grid>
            </div>
          </Box>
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
                justifyContent: "start",
                justifyItems: "start",
                alignItems: "start",
                gridGap: [3, 5],
                gridTemplateColumns: ["1fr", "1fr 1fr", "1fr 1fr", "repeat(4, 1fr)"],
              }}
            >
              <SummaryCard
                sx={{ variant: "cards.primary", border: 0, p: 0, px: 3, py: 2 }}
                name="Portfolio"
                subtitle="Total value in Sense"
                value={summary?.claim.plus(summary?.zero).plus(summary?.lpshare)}
              ></SummaryCard>
              <SummaryCard
                name="Zeros"
                subtitle="Total value of Zero Positions"
                value={summary?.zero}
              ></SummaryCard>
              <SummaryCard
                name="Claim"
                subtitle="Total value of Claim Positions"
                value={summary?.claim}
              ></SummaryCard>
              <SummaryCard
                name="LP Shares"
                subtitle="Total value of LP Shares"
                value={summary?.lpshare}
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
                  opacity: hideUsecases ? 1 : 0,
                  transition: hideUsecases ? "opacity 0.2s 0.4s" : "opacity 0.2s",
                }}
                aria-hidden={!hideUsecases}
              >
                <div>
                  <Switch
                    id="use-cases"
                    variant="small"
                    checked={!hideUsecases}
                    onChange={onUseCasesToggle}
                  />
                </div>
                <Label htmlFor="use-cases" sx={{ fontSize: 1 }}>
                  Use cases
                </Label>
              </Flex>
            </Flex>

            <PositionsSection positions={positions} showName />
          </Box>
        </div>
      ) : (
        <Flex sx={{ m: 5, justifyContent: "center" }}>Please connect your wallet</Flex>
      )}
    </PrimaryLayout>
  );
}
