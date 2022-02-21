/** @jsxImportSource theme-ui */
import { Box, Grid, Button, Flex, Heading, Link as ThemeUILink, Text } from "theme-ui";
import Head from "next/head";
import Link from "next/link";

import PrimaryLayout from "@/components/Layouts/Primary";
import { usePositions } from "@/lib/hooks";
import useAccountsStore from "@/stores/accounts";
import { getNetwork } from "@/lib/network";
import Icon from "@/components/Icon";
import PositionsSection from "@/components/portfolio/PositionsSection";

function UseCase({ header, body, href }: { header: string; body: string; href: string }): JSX.Element {
  return (
    <Flex sx={{ flexDirection: "column", maxWidth: "30rem" }}>
      <Text as="h2" sx={{ fontSize: "2.0rem", fontWeight: "normal" }}>
        {header}
      </Text>
      <Text sx={{ fontSize: "1.3rem", color: "headerGray", mt: 2 }}>{body}</Text>
      <Link href={href}>
        <Flex
          sx={{
            cursor: "pointer",
            fontSize: "1.3rem",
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
        <div>
          <Box
            sx={{
              background: "white",
              mt: [-4, -5],
              px: [0, 2, 4, 7],
              py: [2, 5],
              boxShadow: "tableRow",
              mb: 5,
            }}
          >
            <Heading
              sx={{
                fontSize: [5, 6],
                color: "text",
                fontWeight: "normal",
              }}
            >
              Welcome to Sense!
            </Heading>

            <Grid sx={{ mt: 3, gridTemplateColumns: ["1fr", "1fr", "repeat(3, 1fr)"], gap: [3, 3, 6] }}>
              <UseCase
                header="Explore and Trade Yields"
                body="Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis."
                href={`/${getNetwork()}/rates`}
              />
              <UseCase
                header="Earn a Fixed Rate"
                body="Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis."
                href={`/${getNetwork()}/fixed`}
              />
              <UseCase
                header="Add Liquidity to a Space Pool"
                body="Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis."
                href={`/${getNetwork()}/pool]`}
              />
            </Grid>
          </Box>
          <Box
            sx={{
              maxWidth: "150rem",
              width: "100%",
              margin: "0 auto",
              px: [0, 2, 4, 7],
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
                }}
              >
                Your Positions
              </Heading>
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
