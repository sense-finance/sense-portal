/** @jsxImportSource theme-ui */
import { Box, Flex, Heading, Paragraph } from "theme-ui";
import Head from "next/head";

import PrimaryLayout from "@/components/Layouts/Primary";

import { fadeIn } from "@/lib/keyframes";

function Symbols(): JSX.Element {
  return (
    <div>
      <p>Symbols</p>
    </div>
  );
}

type Position = {
  id: number;
  name: string;
  symbol: string;
  underlying: string;
};

type PositionCardProps = {
  position: Position;
};

function PositionCard({ position }: PositionCardProps): JSX.Element {
  return (
    <Flex>
      <Flex>
        <Heading as="h5">{position.name}</Heading>
        <div>+0.79%</div>
      </Flex>

      <Symbols />
    </Flex>
  );
}

const dummyPositions: Array<Position> = [{ id: 1, name: "cDai Zeros", symbol: "cdai", underlying: "dai" }];

function Positions(): JSX.Element {
  return (
    <Flex>
      <Heading sx={{ fontSize: [4, 5], fontWeight: "light", color: "text" }}>Positions</Heading>
      <Flex>
        {dummyPositions.map((position) => (
          <PositionCard key={position.id} position={position} />
        ))}
      </Flex>
    </Flex>
  );
}

export default function Portfolio(): JSX.Element {
  return (
    <PrimaryLayout
      sx={{
        backgroundColor: "#f7f8f9",
        px: 7,
      }}
    >
      <Head>
        <title>Portfolio</title>
      </Head>

      <Flex sx={{ flexDirection: "column", animation: `${fadeIn} 350ms ease` }}>
        <Flex sx={{ alignItems: "baseline" }}>
          <Heading sx={{ fontSize: [4, 5], fontWeight: "light", color: "text" }}>Portfolio Summary</Heading>
          <Paragraph sx={{ color: "text", ml: 3, fontSize: 4, fontWeight: "bold" }}>$9,435.20</Paragraph>
        </Flex>

        <Box sx={{ height: 560 }}>{/* Here goes the graph section */}</Box>

        <Positions />
      </Flex>
    </PrimaryLayout>
  );
}
