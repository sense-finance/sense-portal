/** @jsxImportSource theme-ui */
import { Box, Flex, Grid, Heading, Paragraph, Button } from "theme-ui";
import * as React from "react";
import Head from "next/head";
import { ethers } from "ethers";
import { dayjs } from "@/lib/dayjs";

import { getContract } from "@/lib/network";
import PrimaryLayout from "@/components/Layouts/Primary";
import PositionList from "@/components/portfolio/PositionList";
import useAccountsStore from "@/stores/accounts";
import useTransactionsStore from "@/stores/transactions";
import { Position } from "@/types/token";

const STUB_POSITIONS: Array<Position> = [
  {
    target: { name: "cDAI", balance: 32000.1, symbol: "cDAI", apy: 6 },
    sToken: { name: "scDAI", balance: 22213.2, symbol: "scDAI", apy: 7 },
    zeros: {
      name: "cDAI Zeros",
      balance: 9345.2,
      symbol: "cDAI-z",
      impliedRate: 10,
      fixedRate: 7,
      maturity: dayjs().month(9).date(1).year(2021).toDate(),
      profit: -9.5,
    },
  },
  {
    target: { name: "cDAI", balance: 32000.1, symbol: "cDAI", apy: 6 },
    sToken: { name: "scDAI", balance: 22213.2, symbol: "scDAI", apy: 7 },
    zeros: {
      name: "cDAI Zeros",
      balance: 9345.2,
      symbol: "cDAI-z",
      impliedRate: 10,
      fixedRate: 7,
      maturity: dayjs().month(10).date(1).year(2021).toDate(),
      profit: -9.5,
    },
    claims: {
      name: "cDAI Claims",
      balance: 12114.33,
      symbol: "cDAI-c",
      impliedRate: 10,
      accruedInterest: 3,
      maturity: dayjs().month(9).date(1).year(2021).toDate(),
      profit: 4.2,
    },
  },
];

export default function Portfolio(): JSX.Element {
  const account = useAccountsStore((state) => state.currentAccount);
  const track = useTransactionsStore((state) => state.track);

  React.useEffect(() => {
    async function run() {
      // const divider = await getContract("Divider");
      // const eventFilter = divider.filters.SeriesInitialized();
      // const series = await divider.queryFilter(eventFilter);
      // console.log(series, "series!");
      // can also do things like:
      // const cDai = await getContract("cDAI");
      // cDai.transfer(<address>, <amount>)
      // const cDai = await getContract("cETH");
      // const cDaiFeed = await getContract("cDAI-AdminFeed");
    }

    run();
  }, []);

  console.log(account);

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
          <Flex sx={{ alignItems: "baseline" }}>
            <Heading sx={{ fontSize: [4, 5], fontWeight: "light", color: "text" }}>Portfolio Summary</Heading>
            <Paragraph sx={{ color: "text", ml: 3, fontSize: 4, fontWeight: "bold" }}>$9,435.20</Paragraph>
          </Flex>

          {/* FIXME: example only */}
          <Flex>
            <Button
              onClick={async () => {
                const token = await getContract("cDAI", true);
                track(() => token.approve(ethers.constants.AddressZero, ethers.constants.MaxUint256));
                // track
              }}
            >
              Send example transaction
            </Button>
          </Flex>
          {/* FIXME: example only */}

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
              <PositionList positions={STUB_POSITIONS} />
            </Grid>
          </Box>
        </Flex>
      ) : (
        <Flex sx={{ m: 5, justifyContent: "center" }}>Please connect your wallet</Flex>
      )}
    </PrimaryLayout>
  );
}
