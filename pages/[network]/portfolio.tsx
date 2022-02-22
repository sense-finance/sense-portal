/** @jsxImportSource theme-ui */
import { useState } from "react";
import { Box, Grid, Button, Flex, Heading, Link as ThemeUILink, Text, Switch, Label } from "theme-ui";
import Head from "next/head";
import Link from "next/link";

import PrimaryLayout from "@/components/Layouts/Primary";
import { usePositions } from "@/lib/hooks";
import useAccountsStore from "@/stores/accounts";
import { getNetwork } from "@/lib/network";
import Icon from "@/components/Icon";
import PositionsSection from "@/components/portfolio/PositionsSection";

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

  return (
    <PrimaryLayout
      sx={{
        backgroundColor: "#f7f8f9",
      }}
    >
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
                      variant="switchSmall"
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
            <Flex sx={{ alignItems: "center", mb: 5 }}>
              <Link passHref href={`/${getNetwork()}/rates`}>
                <ThemeUILink>
                  <Button
                    variant="secondaryOutline"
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
                </ThemeUILink>
              </Link>
              <Heading
                sx={{
                  ml: 4,
                  textAlign: ["center", "center", "left"],
                  fontSize: [5, 6],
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
                    variant="switchSmall"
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
