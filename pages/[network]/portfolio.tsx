/** @jsxImportSource theme-ui */
import { Box, Button, Flex, Grid, Heading, Link as ThemeUILink } from "theme-ui";
import Skeleton from "react-loading-skeleton";
import Head from "next/head";
import Link from "next/link";

import PrimaryLayout from "@/components/Layouts/Primary";
import { PositionCard } from "@/components/portfolio/PositionCard";
import { usePositions } from "@/lib/hooks";
import useAccountsStore from "@/stores/accounts";
import { getNetwork } from "@/lib/network";
import Icon from "@/components/Icon";

export default function Portfolio(): JSX.Element {
  const account = useAccountsStore((state) => state.currentAccount);
  const { positions, isPending } = usePositions(account);

  return (
    <PrimaryLayout
      sx={{
        backgroundColor: "#f7f8f9",
        px: [0, 2, 4, 7],
      }}
    >
      <Head>
        <title>Portfolio</title>
      </Head>
      {account ? (
        <Flex sx={{ flexDirection: "column" }}>
          <Box
            sx={{
              maxWidth: "126.1rem",
              width: "100%",
              px: 3,
              margin: "0 auto",
            }}
          >
            <Flex sx={{ alignItems: "center" }}>
              <Link passHref href={`/${getNetwork()}/rates`}>
                <ThemeUILink>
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

            <Flex sx={{ mt: 6 }}>
              {isPending && (
                <Flex sx={{ flexWrap: "wrap", gap: "5rem" }}>
                  {[...new Array(4)].map((_, i) => (
                    <Skeleton key={i} width="100%" height="44rem" sx={{ minWidth: "25rem" }} />
                  ))}
                </Flex>
              )}
              {positions.length === 0 && !isPending ? (
                <div>You have no positions</div>
              ) : (
                <Flex sx={{ flexWrap: "wrap", gap: "5rem" }}>
                  {positions.map((p) => (
                    <PositionCard
                      position={p}
                      key={`${p.target}-${p.kind}-${p.maturity}`}
                      sx={{ flex: "0 0 auto" }}
                    />
                  ))}
                </Flex>
              )}
            </Flex>
          </Box>
        </Flex>
      ) : (
        <Flex sx={{ m: 5, justifyContent: "center" }}>Please connect your wallet</Flex>
      )}
    </PrimaryLayout>
  );
}
