/** @jsxImportSource theme-ui */
import { Box, Button, Flex, Grid, Heading, Link as ThemeUILink } from "theme-ui";
import Skeleton from "react-loading-skeleton";
import Head from "next/head";
import Link from "next/link";

import PrimaryLayout from "@/components/Layouts/Primary";
import { PositionCard } from "@/components/portfolio/PositionCard";
import { usePositions } from "@/lib/hooks/chainQueries";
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

            <Box sx={{ mt: 6 }}>
              {isPending && (
                <Grid gap="5.6rem 6.3rem" columns={[1, 2, 3, 4]}>
                  <Skeleton width="100%" height="44rem" />
                  <Skeleton width="100%" height="44rem" />
                  <Skeleton width="100%" height="44rem" />
                  <Skeleton width="100%" height="44rem" />
                </Grid>
              )}
              {positions.length === 0 && !isPending ? (
                <div>You have no positions</div>
              ) : (
                <Grid gap="5.6rem 6.3rem" columns={[1, 2, 3, 4]}>
                  {positions.map((p) => (
                    <PositionCard position={p} key={`${p.target}-${p.kind}-${p.maturity}`}></PositionCard>
                  ))}
                </Grid>
              )}
            </Box>
          </Box>
        </Flex>
      ) : (
        <Flex sx={{ m: 5, justifyContent: "center" }}>Please connect your wallet</Flex>
      )}
    </PrimaryLayout>
  );
}
