/** @jsxImportSource theme-ui */
import * as React from "react";
import { Box, Flex, Text, ThemeUIStyleObject, Image } from "theme-ui";
import { Menu, MenuList, MenuButton, MenuItem } from "@reach/menu-button";

import TokenIcon from "@/components/portfolio/TokenIcon";
import { Zero, Claim, Position } from "@/types/token";
import { dayjs } from "@/lib/dayjs";
import { getTargetUnderlying, getTickerMetadata, timeTil } from "@/lib/utils";
import PositionDialog from "./PositionDialog";

interface PositionCardLayoutProps {
  title: string;
  maturity: dayjs.Dayjs;
}

interface PositionCardProps {
  position: Position;
}

interface ZeroCardProps {
  zero: Zero;
}

interface ClaimCardProps {
  claim: Claim;
}

type CardRowProps = {
  title: string;
  value: string | number;
  sx?: ThemeUIStyleObject;
};

function CardRow({ title, value, ...props }: CardRowProps): JSX.Element {
  return (
    <Flex sx={{ height: "2.4rem", mt: 3, justifyContent: "space-between", alignItems: "center" }} {...props}>
      <Text sx={{ fontSize: 1 }}>{title}</Text>
      <Text sx={{ fontSize: 1, fontWeight: "bold" }}>{value}</Text>
    </Flex>
  );
}

const maturityIndicatorStyles = {
  borderTopLeftRadius: 4,
  borderTopRightRadius: 4,
  height: "3.8rem",
  alignItems: "center",
  justifyContent: "center",
};

function PositionCardLayout({
  title,
  maturity,
  children,
}: React.PropsWithChildren<PositionCardLayoutProps>): JSX.Element {
  const now = dayjs();
  const isMatured = now.unix() >= maturity.unix();

  return (
    <Box sx={{ minWidth: "26.8rem" }}>
      {isMatured ? (
        <Flex sx={{ backgroundColor: "green", ...maturityIndicatorStyles }}>
          <Image sx={{ mr: 1 }} src="/images/icons/tada.svg" />
          <Text sx={{ fontSize: 0, fontWeight: "bold", textTransform: "uppercase", color: "white" }}>
            Matured
          </Text>
        </Flex>
      ) : (
        <Flex sx={{ backgroundColor: "#003F7A", ...maturityIndicatorStyles }}>
          <Image sx={{ mr: 1 }} src="/images/icons/clock.svg" />
          <Text sx={{ fontSize: 0, fontWeight: "bold", textTransform: "uppercase", color: "white" }}>
            {timeTil(now, maturity)} till maturity
          </Text>
        </Flex>
      )}
      <Flex
        sx={{
          flexDirection: "column",
          py: 4,
          px: 3,
          fontFamily: "body",
          borderRadius: "medium",
          backgroundColor: "white",
        }}
      >
        <Flex sx={{ justifyContent: "center" }}>
          <h2
            sx={{
              fontSize: 3,
              fontWeight: "bold",
              my: 0,
            }}
          >
            {title}
          </h2>
        </Flex>

        {children}
      </Flex>
    </Box>
  );
}

function ManageDropdown({ children }): JSX.Element {
  return (
    <Menu>
      <MenuButton
        sx={{
          borderRadius: "small",
          border: (theme) => `1px solid ${theme?.colors?.primary}`,
          backgroundColor: "white",
          color: "primary",
          py: 2,
          px: 3,
          fontSize: 2,
        }}
      >
        Manage
      </MenuButton>
      <MenuList
        sx={{
          borderRadius: "small",
          border: (theme) => `1px solid ${theme?.colors?.primary}`,
          backgroundColor: "white",
          color: "primary",
          boxShadow: "lightPrimary",
          mt: 1,
          py: 2,
          px: 3,
        }}
      >
        {children}
      </MenuList>
    </Menu>
  );
}

enum ZeroActionName {
  Lend = "Lend",
  Sell = "Sell",
  Redeem = "Redeem",
  Migrate = "Migrate",
}

export function ZeroCard({ zero }: React.PropsWithChildren<ZeroCardProps>): JSX.Element {
  const [selectedAction, setSelectedAction] = React.useState<ZeroActionName | undefined>();

  const now = dayjs();
  const isMatured = now.unix() >= zero.maturity.unix();

  const actions = isMatured
    ? [ZeroActionName.Lend, ZeroActionName.Sell]
    : [ZeroActionName.Lend, ZeroActionName.Redeem, ZeroActionName.Migrate];

  const tokenIconElement = (
    <TokenIcon
      token={getTargetUnderlying(zero.target) ?? zero.target}
      protocol={getTickerMetadata(zero.target)?.icon}
      assetType="zeros"
    />
  );

  return (
    <PositionCardLayout title={`${zero.target} Zeroes`} maturity={zero.maturity}>
      {tokenIconElement}

      <CardRow title="Implied Rate" value={`${zero.impliedRate.toFixed(2)}%`} />
      <CardRow title="Maturity" value={zero.maturity.format("MMM Do YYYY")} />

      <Flex sx={{ pt: 3, justifyContent: "space-between", alignItems: "center", marginTop: "3.2rem" }}>
        <Text sx={{ fontSize: 1 }}>Balance</Text>
        <Text sx={{ fontSize: 3, fontWeight: "bold" }}>{zero.balance.toFixed(3)}</Text>
      </Flex>

      <Flex
        sx={{
          pt: 4,
          justifyContent: "center",
        }}
      >
        <ManageDropdown>
          {actions.map((action) => (
            <MenuItem key={action} onSelect={() => setSelectedAction(action)}>
              {action}
            </MenuItem>
          ))}
        </ManageDropdown>
      </Flex>

      <PositionDialog
        isOpen={selectedAction !== undefined}
        onDismiss={() => setSelectedAction(undefined)}
        position={zero}
        title={selectedAction ?? ""}
        tokenIcon={tokenIconElement}
      />
    </PositionCardLayout>
  );
}

enum ClaimActionName {
  Collect = "Collect",
  Sell = "Sell",
}

export function ClaimCard({ claim }: React.PropsWithChildren<ClaimCardProps>): JSX.Element {
  const [selectedAction, setSelectedAction] = React.useState<ClaimActionName | undefined>();

  const now = dayjs();
  const isMatured = now.unix() >= claim.maturity.unix();

  const actions = isMatured ? [ClaimActionName.Collect, ClaimActionName.Sell] : [ClaimActionName.Collect];

  const tokenIconElement = (
    <TokenIcon
      token={getTargetUnderlying(claim.target) ?? claim.target}
      protocol={getTickerMetadata(claim.target)?.icon}
      assetType="claims"
    />
  );

  return (
    <PositionCardLayout title={`${claim.target} Claims`} maturity={claim.maturity}>
      {tokenIconElement}

      {claim.apy ? <CardRow title="Current APY" value={`${claim.apy.toFixed(2)}%`} /> : null}
      <CardRow title="Maturity" value={claim.maturity.format("MMM Do YYYY")} />

      <Flex sx={{ pt: 3, justifyContent: "space-between", alignItems: "center", marginTop: "3.2rem" }}>
        <Text sx={{ fontSize: 1 }}>Balance</Text>
        <Text sx={{ fontSize: 3, fontWeight: "bold" }}>{claim.balance.toFixed(3)}</Text>
      </Flex>

      <Flex
        sx={{
          pt: 4,
          justifyContent: "center",
        }}
      >
        <ManageDropdown>
          {actions.map((action) => (
            <MenuItem key={action} onSelect={() => setSelectedAction(action)}>
              {action}
            </MenuItem>
          ))}
        </ManageDropdown>
      </Flex>

      <PositionDialog
        isOpen={selectedAction !== undefined}
        onDismiss={() => setSelectedAction(undefined)}
        position={claim}
        title={selectedAction ?? ""}
        tokenIcon={tokenIconElement}
      />
    </PositionCardLayout>
  );
}

export function PositionCard({ position, ...props }: PositionCardProps): JSX.Element {
  return position.kind === "zero" ? (
    <ZeroCard zero={position} {...props} />
  ) : (
    <ClaimCard claim={position} {...props} />
  );
}
