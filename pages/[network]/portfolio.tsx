/** @jsxImportSource theme-ui */
import { Box, Button, Flex, Grid, Heading, Paragraph, Text, ThemeUIStyleObject } from "theme-ui";
import Head from "next/head";
import Image from "next/image";

import PrimaryLayout from "@/components/Layouts/Primary";
import { Claim, SToken, Target, TokenKind, Zero } from "../../types/token";
import { dayjs } from "../../lib/dayjs";
import { moneyStr } from "../../lib/utils";

type SymbolProps = {
  symbol: unknown;
  sx?: ThemeUIStyleObject;
};

function Symbol({ symbol, ...props }: SymbolProps): JSX.Element {
  return (
    <Flex sx={{ py: 5, justifyContent: "center", alignItems: "center" }}>
      <Image
        src={`/images/currency/${symbol}.svg`}
        alt={`${symbol} token`}
        width={90}
        height={90}
        {...props}
      />
    </Flex>
  );
}

type Position = {
  target: Target;
  sToken?: SToken;
  zeros?: Zero;
  claims?: Claim;
};

type CardRowProps = {
  title: string;
  value: string | number;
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

type TokenCardProps = {
  token: TokenKind;
};

function TokenCard({ token, children }: React.PropsWithChildren<TokenCardProps>): JSX.Element {
  return (
    <Box>
      <Flex
        sx={{
          flexDirection: "column",
          py: 4,
          px: 5,
          fontFamily: "body",
          borderRadius: "medium",
          "&:hover": {
            backgroundColor: "white",
          },
        }}
      >
        <Flex sx={{ justifyContent: "center" }}>
          <h5
            sx={{
              fontSize: 4,
              my: 0,
            }}
          >
            {token.name}
          </h5>
        </Flex>

        <Symbol symbol={token.symbol} />

        {children}

        <Flex sx={{ pt: 5, justifyContent: "center" }}>
          <Button
            sx={{
              width: "fit-content",
              backgroundColor: "transparent",
              py: "1.2rem",
              px: 3,
              fontFamily: "body",
              fontSize: 1,
              lineHeight: "1.6rem",
              borderRadius: "round",
              border: `2px solid #E6E8EC`,
              color: "text",
              "&:hover": {
                border: "2px solid #45A6FF",
                color: "primary",
              },
            }}
          >
            Supercharge
          </Button>
        </Flex>
      </Flex>
    </Box>
  );
}

const dummyPositions: Array<Position> = [
  {
    target: { name: "cDai", balance: 32000.1, symbol: "cDai", apy: 6 },
    sToken: { name: "scDai", balance: 22213.2, symbol: "scDai", apy: 7 },
    zeros: {
      name: "cDai Zeros",
      balance: 9345.2,
      symbol: "cDai-z",
      impliedRate: 10,
      fixedRate: 7,
      maturity: dayjs().month(9).date(1).year(2021).toDate(),
      profit: -9.5,
    },
  },
  {
    target: { name: "cDai", balance: 32000.1, symbol: "cDai", apy: 6 },
    sToken: { name: "scDai", balance: 22213.2, symbol: "scDai", apy: 7 },
    zeros: {
      name: "cDai Zeros",
      balance: 9345.2,
      symbol: "cDai-z",
      impliedRate: 10,
      fixedRate: 7,
      maturity: dayjs().month(9).date(1).year(2021).toDate(),
      profit: -9.5,
    },
    claims: {
      name: "cDai Claims",
      balance: 12114.33,
      symbol: "cDai-c",
      impliedRate: 10,
      accruedInterest: 3,
      maturity: dayjs().month(9).date(1).year(2021).toDate(),
      profit: 4.2,
    },
  },
];

function EmptyCard({ name }: { name: string }) {
  return (
    <Flex
      sx={{
        flexDirection: "column",
        px: 6,
        fontFamily: "heading",
        fontSize: 4,
        fontWeight: "light",
        color: "text",
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      This position doesn&apos;t have any {name}.
    </Flex>
  );
}

function PositionRow({ position }): JSX.Element {
  return (
    <>
      <TokenCard token={position.target}>
        <CardRow title="Current APY" value={`${position.target.apy}%`} />
        <CardRow title="Balance" value={moneyStr(position.target.balance)} sx={{ pt: 5, fontSize: 4 }} />
      </TokenCard>
      {position.sToken ? (
        <TokenCard token={position.sToken}>
          <CardRow title="Current APY" value={`${position.sToken.apy}%`} />
          <CardRow title="Balance" value={moneyStr(position.sToken.balance)} sx={{ pt: 5, fontSize: 4 }} />
        </TokenCard>
      ) : (
        <EmptyCard name="sTokens" />
      )}
      {position.zeros ? (
        <TokenCard token={position.zeros}>
          <CardRow title="Current Implied Rate" value={`${position.zeros.impliedRate}%`} />
          <CardRow title="Sell for" value={`${position.zeros.profit}% profit`} />
          <CardRow title="Hold for" value={`${position.zeros.fixedRate}% fixed rate`} />
          <CardRow title="Series Maturity" value={dayjs(position.zeros.maturity).format("MMM Do")} />
          <CardRow title="Balance" value={moneyStr(position.zeros.balance)} sx={{ pt: 5, fontSize: 4 }} />
        </TokenCard>
      ) : (
        <EmptyCard name="Zeros" />
      )}
      {position.claims ? (
        <TokenCard token={position.claims}>
          <CardRow title="Current Implied Rate" value={`${position.claims.impliedRate}%`} />
          <CardRow title="Sell for" value={`${position.claims.profit}% profit`} />
          <CardRow title="Series Maturity" value={dayjs(position.claims.maturity).format("MMM Do")} />
          <CardRow title="Balance" value={moneyStr(position.claims.balance)} sx={{ pt: 5, fontSize: 4 }} />
        </TokenCard>
      ) : (
        <EmptyCard name="Claims" />
      )}
    </>
  );
}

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
        {dummyPositions.map((position, idx) => (
          <PositionRow key={`${position.target.name}-${idx}`} position={position} />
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
