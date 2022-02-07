/** @jsxImportSource theme-ui */
import { Box, Button, Flex, Heading, Link as ThemeUILink } from "theme-ui";
import Head from "next/head";
import Link from "next/link";

import PrimaryLayout from "@/components/Layouts/Primary";
import { usePositions } from "@/lib/hooks";
import useAccountsStore from "@/stores/accounts";
import { getNetwork } from "@/lib/network";
import Icon from "@/components/Icon";
import PositionsSection from "@/components/portfolio/PositionsSection";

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
        <div>
          <Box
            sx={{
              maxWidth: "150rem",
              width: "100%",
              px: 3,
              margin: "0 auto",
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
