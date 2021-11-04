/** @jsxImportSource theme-ui */
import * as React from "react";
import { Box, Button, ButtonProps, Flex, Text, ThemeUIStyleObject } from "theme-ui";

import Symbol from "@/components/portfolio/Symbol";
import TxDialog from "@/components/portfolio/TxDialog";
import { Asset, Position } from "@/types/token";
import { dayjs } from "@/lib/dayjs";
import { moneyStr } from "@/lib/utils";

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

function TokenCTA({ children, ...props }: ButtonProps): JSX.Element {
  return (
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
        border: (theme) => `2px solid ${theme?.colors?.gray}`,
        color: "text",
        "&:hover": {
          // @ts-ignore
          border: (theme) => `2px solid ${theme.colors.primary}`,
          color: "primary",
        },
      }}
      {...props}
    >
      {children}
    </Button>
  );
}

type TokenCardProps = {
  token: Asset;
  button: JSX.Element;
};

function TokenCard({ token, children, button }: React.PropsWithChildren<TokenCardProps>): JSX.Element {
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

        {children}

        <Flex sx={{ pt: 5, justifyContent: "center" }}>{button}</Flex>
      </Flex>
    </Box>
  );
}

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
  const [isOpen, toggleIsOpen] = React.useReducer((prevOpen) => !prevOpen, false);

  const cardActionCreator = (action: () => Promise<unknown>) => async () => {
    await action();
    toggleIsOpen();
  };

  const handleLend = toggleIsOpen;
  // const handleLend = cardActionCreator(() => {});

  return (
    <>
      <TokenCard token={position.target} button={<TokenCTA onClick={toggleIsOpen}>Supercharge</TokenCTA>}>
        <Symbol symbol="cDAI" underlying="dai" protocol="comp" />
        <CardRow title="Current APY" value={`${position.target.apy}%`} />
        <CardRow title="Balance" value={moneyStr(position.target.balance)} sx={{ pt: 5, fontSize: 4 }} />
      </TokenCard>
      {position.sToken ? (
        <TokenCard token={position.sToken} button={<TokenCTA onClick={toggleIsOpen}>Withdraw</TokenCTA>}>
          <Symbol symbol="scDAI" underlying="dai" protocol="comp" isSToken />
          <CardRow title="Current APY" value={`${position.sToken.apy}%`} />
          <CardRow title="Balance" value={moneyStr(position.sToken.balance)} sx={{ pt: 5, fontSize: 4 }} />
        </TokenCard>
      ) : (
        <EmptyCard name="sTokens" />
      )}
      {position.zeros ? (
        <TokenCard token={position.zeros} button={<TokenCTA onClick={toggleIsOpen}>Lend</TokenCTA>}>
          <Symbol symbol="cDAI Zeros" underlying="dai" protocol="comp" assetType="zeros" />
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
        <TokenCard
          token={position.claims}
          button={
            <Flex
              sx={{
                flex: "1",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <TokenCTA onClick={toggleIsOpen}>Recycle</TokenCTA>
              <span>or</span>
              <TokenCTA onClick={handleLend}>Lend</TokenCTA>
            </Flex>
          }
        >
          <Symbol symbol="cDAI Zeros" underlying="dai" protocol="comp" assetType="claims" />
          <CardRow title="Current Implied Rate" value={`${position.claims.impliedRate}%`} />
          <CardRow title="Sell for" value={`${position.claims.profit}% profit`} />
          <CardRow title="Series Maturity" value={dayjs(position.claims.maturity).format("MMM Do")} />
          <CardRow title="Balance" value={moneyStr(position.claims.balance)} sx={{ pt: 5, fontSize: 4 }} />
        </TokenCard>
      ) : (
        <EmptyCard name="Claims" />
      )}
      {isOpen && <TxDialog isOpen={isOpen} onDismiss={toggleIsOpen} position={position} />}
    </>
  );
}

type PositionListProps = {
  positions: Array<Position>;
};

export default function PositionList({ positions }: PositionListProps): JSX.Element {
  return (
    <>
      {positions.map((position, idx) => (
        <PositionRow key={`${position.target.name}-${idx}`} position={position} />
      ))}
    </>
  );
}
