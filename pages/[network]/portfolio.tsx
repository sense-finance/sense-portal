/** @jsxImportSource theme-ui */
import { Box, Flex, Heading, Paragraph } from "theme-ui";
import Head from "next/head";

import PrimaryLayout from "@/components/Layouts/Primary";
import Positions from "@/components/portfolio/Positions";

export default function Portfolio(): JSX.Element {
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

        <Positions />
      </Flex>
    </PrimaryLayout>
  );
}
