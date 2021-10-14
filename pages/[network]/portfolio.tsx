/** @jsxImportSource theme-ui */
import { Box, Button, Flex, Grid, Heading, Paragraph, Text, ThemeUIStyleObject } from "theme-ui";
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

type CardRowProps = {
  title: string;
  value: string;
  sx?: ThemeUIStyleObject;
};

function CardRow({ title, value, ...props }: CardRowProps): JSX.Element {
  return (
    <Flex sx={{ pt: 3, justifyContent: "space-between", alignItems: "center" }} {...props}>
      <Text sx={{ fontSize: 2 }}>{title}</Text>
      <Text sx={{ fontWeight: "bold" }}>{value}</Text>
    </Flex>
  );
}

function PositionCard({ position }: PositionCardProps): JSX.Element {
  return (
    <Flex
      sx={{
        flexDirection: "column",
        py: 4,
        px: 5,
        backgroundColor: "white",
        fontFamily: "body",
        borderRadius: "small",
      }}
    >
      <Flex sx={{ justifyContent: "space-between", alignItems: "center" }}>
        <h5
          sx={{
            fontSize: 4,
            my: 0,
          }}
        >
          {position.name}
        </h5>
        <div
          sx={{
            py: "0.2rem",
            px: "0.8rem",
            fontSize: 0,
            fontWeight: "bold",
            lineHeight: "2rem",
            backgroundColor: Math.random() < 0.5 ? "red" : "green",
            borderRadius: "round",
            color: "whiteText",
          }}
        >
          +0.79%
        </div>
      </Flex>

      <Symbols />

      <CardRow title="Implied rate" value="10%" />
      <CardRow title="Sell for" value="-9.50%" />
      <CardRow title="Maturity" value="Oct 1st" />
      <CardRow title="Balance" value="9,435.20" sx={{ pt: 5, fontSize: 4 }} />

      <Flex sx={{ pt: 5, justifyContent: "center" }}>
        <Button
          sx={{
            width: "fit-content",
            backgroundColor: "background",
            py: "1.2rem",
            px: 3,
            fontFamily: "body",
            fontSize: 1,
            lineHeight: "1.6rem",
            borderRadius: "round",
            border: "2px solid #45A6FF",
            color: "primary",
          }}
        >
          Supercharge
        </Button>
      </Flex>
    </Flex>
  );
}

const dummyPositions: Array<Position> = [
  { id: 1, name: "cDai Zeros", symbol: "cdai", underlying: "dai" },
  { id: 2, name: "cDai Zeros", symbol: "cdai", underlying: "dai" },
  { id: 3, name: "cDai Zeros", symbol: "cdai", underlying: "dai" },
  { id: 4, name: "cDai Zeros", symbol: "cdai", underlying: "dai" },
];

function Positions(): JSX.Element {
  return (
    <Box>
      <Heading
        sx={{ textAlign: ["center", "center", "left"], fontSize: [4, 5], fontWeight: "light", color: "text" }}
      >
        Positions
      </Heading>

      <Grid
        gap={[3, 3, 3, 4]}
        columns={[1, 2, 3, 4]}
        sx={{ pt: ["4rem", "7rem"], px: [0, "2rem", "4rem", "6rem"] }}
      >
        {dummyPositions.map((position) => (
          <PositionCard key={position.id} position={position} />
        ))}
      </Grid>
    </Box>
  );
}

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

      <Flex sx={{ flexDirection: "column", animation: `${fadeIn} 350ms ease` }}>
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
