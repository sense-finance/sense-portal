/** @jsxImportSource theme-ui */
import * as React from "react";
import { Box, Flex, Grid, Heading, Paragraph } from "theme-ui";
import Head from "next/head";
import { ethers } from "ethers";

import { getContract } from "@/lib/network";
import PrimaryLayout from "@/components/Layouts/Primary";
import Positions from "@/components/portfolio/Positions";
import TxDialog from "@/components/portfolio/TxDialog";

const STUB_USER = "0x25125eb3f41fd79f14f6ce5adf81930f1356ab7b";

export default function Portfolio(): JSX.Element {
  const [isOpen, setIsOpen] = React.useState(true);

  React.useEffect(() => {
    const getDaiBalance = async () => {
      const token = await getContract("cDAI");
      const balance = await token.balanceOf(STUB_USER);
      console.log(ethers.utils.formatUnits(balance, 8), "user cDAI balance");
    };

    getDaiBalance();
  }, []);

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
      <Flex sx={{ flexDirection: "column" }}>
        <Flex sx={{ alignItems: "baseline" }}>
          <Heading sx={{ fontSize: [4, 5], fontWeight: "light", color: "text" }}>Portfolio Summary</Heading>
          <Paragraph sx={{ color: "text", ml: 3, fontSize: 4, fontWeight: "bold" }}>$9,435.20</Paragraph>
        </Flex>

        <Box sx={{ height: "cart" }}>{/* Here goes the graph section */}</Box>

        <Box>
          <Heading
            sx={{
              textAlign: ["center", "center", "left"],
              fontSize: [4, 5],
              fontWeight: "light",
              color: "text",
            }}
          >
            Positions
          </Heading>

          <Grid
            gap={[3, 3, 4, 5]}
            columns={[1, 2, 3, 4]}
            sx={{ pt: ["4rem", "7rem"], px: [0, "2rem", "4rem", "6rem"] }}
          >
            <Positions />
          </Grid>
        </Box>
      </Flex>
      {isOpen && <TxDialog isOpen={isOpen} onDismiss={() => setIsOpen(false)} />}
    </PrimaryLayout>
  );
}
