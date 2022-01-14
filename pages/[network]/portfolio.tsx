/** @jsxImportSource theme-ui */
import { Box, Button, Flex, Heading, Link as ThemeUILink } from "theme-ui";
import Skeleton from "react-loading-skeleton";
import Head from "next/head";
import Link from "next/link";

import PrimaryLayout from "@/components/Layouts/Primary";
import { ZeroCard, ClaimCard, PoolPositionCard } from "@/components/portfolio/PositionCard";
import { usePositions } from "@/lib/hooks";
import useAccountsStore from "@/stores/accounts";
import { getNetwork } from "@/lib/network";
import Icon from "@/components/Icon";

export default function Portfolio(): JSX.Element {
  const account = useAccountsStore((state) => state.currentAccount);
  const { positions } = usePositions(account);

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

            <Flex sx={{ mt: 6 }}>
              {!positions ? (
                <Flex sx={{ flexWrap: "wrap", gap: "5rem" }}>
                  {[...new Array(4)].map((_, i) => (
                    <Skeleton key={i} width="100%" height="44rem" sx={{ minWidth: "25rem" }} />
                  ))}
                </Flex>
              ) : positions.length === 0 ? (
                <div>You have no positions</div>
              ) : (
                <Flex
                  sx={{
                    flexWrap: "wrap",
                    gap: ["2rem", "2rem", "5rem"],
                    justifyContent: ["center", "center", "center", "flex-start"],
                  }}
                >
                  {positions.map((p) => {
                    const props = {
                      key: `${p.target}-${p.kind}-${p.maturity}`,
                    };

                    switch (p.kind) {
                      case "claim":
                        return <ClaimCard claim={p} {...props} hideBuy />;
                      case "zero":
                        return <ZeroCard zero={p} {...props} hideBuy />;
                      case "lpshare":
                        return <PoolPositionCard position={p} key={p.address} sx={{ flex: "0 0 auto" }} />;
                    }
                  })}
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
