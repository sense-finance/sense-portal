/** @jsxImportSource theme-ui */
import { PropsWithChildren, useState } from "react";
import { Flex, Text, ThemeUIStyleObject, Image, Grid } from "theme-ui";
import { Menu, MenuList, MenuButton, MenuItem } from "@reach/menu-button";
import { lighten } from "@theme-ui/color";
import Link from "next/link";

import TokenIcon from "@/components/TokenIcon";
import ZeroDialog from "@/components/portfolio/ZeroDialog";
import SellClaimDialog from "@/components/portfolio/SellClaimDialog";
import CollectClaimDialog from "@/components/portfolio/CollectClaimDialog";
import { Zero, Claim, Position } from "@/types/models";
import { dayjs } from "@/lib/dayjs";
import { getNetwork } from "@/lib/network";
import { getTargetUnderlying, getTickerMetadata, timeTil, doNothing } from "@/lib/utils";
import { useAccruedYield } from "@/lib/hooks";

interface PositionCardLayoutProps {
  title: string;
  maturity: dayjs.Dayjs;
  target: string;
  assetType: "zero" | "claim";
}

interface PositionCardProps {
  position: Position;
  showBuy?: boolean;
  sx?: ThemeUIStyleObject;
}

interface ZeroCardProps {
  showBuy?: boolean;
  zero: Zero;
}

interface ClaimCardProps {
  showBuy?: boolean;
  claim: Claim;
}

type CardDataProps = {
  title: string;
  value: string | number;
  sx?: ThemeUIStyleObject;
};

function CardData({ title, value, ...props }: CardDataProps): JSX.Element {
  return (
    <Flex sx={{ flexDirection: "column" }} {...props}>
      <Text variant="caps">{title}</Text>
      <Text sx={{ fontSize: 0, color: "#8E8E8E", display: "block", mt: 1 }}>{value}</Text>
    </Flex>
  );
}

const maturityIndicatorStyles = {
  borderTopLeftRadius: "medium",
  borderTopRightRadius: "medium",
  height: "3.8rem",
  alignItems: "center",
  justifyContent: "center",
};

function PositionCardLayout({
  title,
  target,
  assetType,
  maturity,
  children,
  ...props
}: PropsWithChildren<PositionCardLayoutProps>): JSX.Element {
  const now = dayjs();
  const isMatured = now.unix() >= maturity.unix();

  return (
    <Flex sx={{ flexDirection: "column", minWidth: "26.8rem" }} {...props}>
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
          flex: 1,
          flexDirection: "column",
          py: 4,
          px: 3,
          fontFamily: "body",
          borderBottomLeftRadius: "medium",
          borderBottomRightRadius: "medium",
          backgroundColor: "white",
        }}
      >
        <Flex sx={{ justifyContent: "center" }}>
          <Link href={`/${getNetwork()}/rates/${target}`}>
            <h2
              sx={{
                cursor: "pointer",
                fontSize: 3,
                fontWeight: "bold",
                my: 0,
              }}
            >
              {target} <span sx={{ textTransform: "capitalize" }}>{assetType}s</span>
            </h2>
          </Link>
        </Flex>

        <Link href={`/${getNetwork()}/rates/${target}`}>
          <Flex sx={{ justifyContent: "center" }}>
            <TokenIcon
              sx={{ cursor: "pointer" }}
              token={getTargetUnderlying(target) ?? target}
              protocol={getTickerMetadata(target)?.icon}
              assetType={assetType}
            />
          </Flex>
        </Link>

        {children}
      </Flex>
    </Flex>
  );
}

function ManageDropdown({ children }): JSX.Element {
  return (
    <Menu>
      <MenuButton
        sx={{
          variant: "buttons.primaryOutline",
          fontSize: 2,
        }}
      >
        Manage
      </MenuButton>
      <MenuList sx={{ variant: "popover.primary", minWidth: "10rem" }}>{children}</MenuList>
    </Menu>
  );
}

const menuItemStyles = { variant: "popover.item.primary" };

export function ZeroCard({ zero, showBuy = true, ...props }: PropsWithChildren<ZeroCardProps>): JSX.Element {
  const now = dayjs();
  const isMatured = now.unix() >= zero.maturity.unix();

  const [dialogAction, setDialogAction] = useState<"sell" | "redeem" | undefined>(undefined);

  function handleDismissDialog() {
    setDialogAction(undefined);
  }

  const _avgProfitLoss = zero.totalSellPriceInUnderlying
    .div(zero.totalPricePurchasedInUnderlying)
    .minus(1)
    .times(100);
  // When the profit and loss is negative and small, it shows up as -0.00% on our UI.
  // So we take the absolute value so it shows up as 0.00% instead.
  const avgProfitLoss =
    _avgProfitLoss.isNegative() && _avgProfitLoss.gt(-0.01) ? _avgProfitLoss.abs() : _avgProfitLoss;
  const fixedRate = zero.balanceInUnderlying.div(zero.totalPricePurchasedInUnderlying).minus(1).times(100);

  return (
    <PositionCardLayout
      target={zero.target}
      assetType="zero"
      title={`${zero.target} Zeros`}
      maturity={zero.maturity}
      {...props}
    >
      <Grid columns="1fr 1fr" sx={{ mt: 3, pt: 3, borderTop: "0.1rem solid", borderColor: "muted" }}>
        <CardData title="Maturity" value={zero.maturity.format("MMM Do YYYY")} />
        <CardData
          title="Cost Basis"
          value={`${zero.totalPricePurchasedInUnderlying.toFormat(3)} ${zero.underlying}`}
        />
        <CardData title="Fixed Rate" value={`${fixedRate.toFixed(3)}%`} />
        <CardData title="Balance" value={zero.balance.toFixed(3)} />
      </Grid>

      <Flex
        sx={{
          mt: 3,
          py: 3,
          borderTop: "0.1rem solid",
          borderBottom: "0.1rem solid",
          borderColor: "muted",
          flexDirection: "column",
        }}
      >
        <Text variant="caps">Sell Now</Text>
        <Text sx={{ fontSize: "1.8rem", fontWeight: "bold", lineHeight: 2 }}>
          {zero.totalSellPriceInUnderlying.toFormat(3)} {zero.underlying}
        </Text>

        <Text sx={{ fontSize: 0, fontWeight: "bold", color: "#8E8E8E" }}>
          Avg Profit / Loss: <Text sx={{ color: "text", pl: 1 }}>{avgProfitLoss.toFormat(3)}%</Text>
        </Text>

        <Text
          sx={{
            fontSize: 0,
            textTransform: "uppercase",
            fontWeight: "bold",
            letterSpacing: "0.075rem",
            mt: 4,
          }}
        >
          Redeem Later
        </Text>
        <Text sx={{ fontSize: "1.8rem", fontWeight: "bold", lineHeight: 2 }}>
          {zero.balance.toFormat(3)} {zero.underlying}
        </Text>

        <Text sx={{ fontSize: 0, fontWeight: "bold", color: "#8E8E8E" }}>
          Redeem on {zero.maturity.format("MMM Do")}:{" "}
          <Text sx={{ color: "text", pl: 1 }}>{fixedRate.toFormat(3)}%</Text>
        </Text>
      </Flex>

      <Flex
        sx={{
          flex: 1,
          alignItems: "flex-end",
          pt: 5,
          justifyContent: "center",
        }}
      >
        <ManageDropdown>
          {!isMatured && showBuy && (
            <Link
              href={`/${getNetwork()}/rates/${zero.target}?action=short&maturity=${zero.maturity.unix()}`}
            >
              {/* eslint-disable-next-line @typescript-eslint/no-empty-function */}
              <MenuItem onSelect={doNothing} sx={menuItemStyles}>
                Buy
              </MenuItem>
            </Link>
          )}
          <MenuItem onSelect={() => setDialogAction("sell")} sx={menuItemStyles}>
            Sell
          </MenuItem>
          {isMatured && (
            <MenuItem onSelect={() => setDialogAction("redeem")} sx={menuItemStyles}>
              Redeem
            </MenuItem>
          )}
        </ManageDropdown>
      </Flex>

      {/* TODO: Dialog manager. We must optionally render the dialogs are they
        are continuously making calls when rendered, but we want them to
        render nicely on enter and exit. */}
      {dialogAction && (
        <ZeroDialog
          action={dialogAction}
          zero={zero}
          isOpen={!!dialogAction}
          onDismiss={handleDismissDialog}
        />
      )}
    </PositionCardLayout>
  );
}

export function ClaimCard({
  claim,
  showBuy = true,
  ...props
}: PropsWithChildren<ClaimCardProps>): JSX.Element {
  const [dialogAction, setDialogAction] = useState<"sell" | "collect" | undefined>(undefined);
  const now = dayjs();
  const isMatured = now.unix() >= claim.maturity.unix();

  const { accruedYieldInUnderlying } = useAccruedYield(claim);

  const _avgProfitLoss = claim.totalSellPriceInUnderlying
    .div(claim.totalPricePurchasedInUnderlying)
    .minus(1)
    .times(100);
  // When the profit and loss is negative and small, it shows up as -0.00% on our UI.
  // So we take the absolute value so it shows up as 0.00% instead.
  const avgProfitLoss =
    _avgProfitLoss.isNegative() && _avgProfitLoss.gt(-0.01) ? _avgProfitLoss.abs() : _avgProfitLoss;

  function handleDismissDialog() {
    setDialogAction(undefined);
  }

  return (
    <PositionCardLayout
      target={claim.target}
      assetType="claim"
      title={`${claim.target} Claims`}
      maturity={claim.maturity}
      {...props}
    >
      <Grid columns="auto auto" sx={{ mt: 3, pt: 3, borderTop: "0.1rem solid", borderColor: "muted" }}>
        <CardData title="Maturity" value={claim.maturity.format("MMM Do YYYY")} />
        <CardData
          title="Cost Basis"
          value={`${claim.totalPricePurchasedInUnderlying.toFormat(3)} ${claim.underlying}`}
        />
        <CardData
          title={`${claim.target} Current APY`}
          value={claim.apy ? `${claim.apy.toFixed(2)}%` : "N/A"}
        />
        <CardData title="Balance" value={claim.balance.toFixed(3)} />
      </Grid>

      <Flex
        sx={{
          mt: 3,
          py: 3,
          borderTop: "0.1rem solid",
          borderBottom: "0.1rem solid",
          borderColor: "muted",
          flexDirection: "column",
        }}
      >
        <Text variant="caps">Sell Now</Text>
        <Text sx={{ fontSize: "1.8rem", fontWeight: "bold", lineHeight: 2 }}>
          {claim.totalSellPriceInUnderlying.toFormat(3)} {claim.underlying}
        </Text>

        <Text sx={{ fontSize: 0, fontWeight: "bold", color: "#8E8E8E" }}>
          Avg Profit / Loss: <Text sx={{ color: "text", pl: 1 }}>{avgProfitLoss.toFormat(3)}%</Text>
        </Text>

        <Text variant="caps" sx={{ mt: 4 }}>
          Collect Now
        </Text>
        <Text sx={{ fontSize: "1.8rem", fontWeight: "bold", lineHeight: 2 }}>
          {accruedYieldInUnderlying?.toFixed(3)} {claim.underlying}
        </Text>
        <Text sx={{ fontSize: 0, fontWeight: "bold", color: "#8E8E8E" }}>Collect accrued yield</Text>
      </Flex>

      <Flex
        sx={{
          pt: 5,
          justifyContent: "center",
        }}
      >
        <ManageDropdown>
          {!isMatured && showBuy && (
            <Link
              href={`/${getNetwork()}/rates/${claim.target}?action=long&maturity=${claim.maturity.unix()}`}
            >
              {/* eslint-disable-next-line @typescript-eslint/no-empty-function */}
              <MenuItem onSelect={() => {}} sx={menuItemStyles}>
                Buy
              </MenuItem>
            </Link>
          )}
          {!isMatured && (
            <MenuItem onSelect={() => setDialogAction("sell")} sx={menuItemStyles}>
              Sell
            </MenuItem>
          )}
          <MenuItem onSelect={() => setDialogAction("collect")} sx={menuItemStyles}>
            Collect
          </MenuItem>
        </ManageDropdown>
      </Flex>

      {dialogAction === "sell" && (
        <SellClaimDialog claim={claim} isOpen={dialogAction === "sell"} onDismiss={handleDismissDialog} />
      )}
      {dialogAction === "collect" && (
        <CollectClaimDialog
          claim={claim}
          isOpen={dialogAction === "collect"}
          onDismiss={handleDismissDialog}
        />
      )}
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
