/** @jsxImportSource theme-ui */
import { PropsWithChildren, useState } from "react";
import { Flex, Text, ThemeUIStyleObject, Image } from "theme-ui";
import { Menu, MenuList, MenuButton, MenuItem } from "@reach/menu-button";
import useSWR from "swr";
import { lighten } from "@theme-ui/color";
import Link from "next/link";

import TokenIcon from "@/components/portfolio/TokenIcon";
import ZeroDialog from "@/components/portfolio/ZeroDialog";
import SellClaimDialog from "@/components/portfolio/SellClaimDialog";
import CollectClaimDialog from "@/components/portfolio/CollectClaimDialog";
import { Zero, Claim, Position } from "@/types/token";
import { dayjs } from "@/lib/dayjs";
import { ONE_MINUTE_MS } from "@/lib/constants";
import { chainApi } from "@/lib/api";
import { getNetwork } from "@/lib/network";
import { getTargetUnderlying, getTickerMetadata, timeTil, doNothing } from "@/lib/utils";

interface PositionCardLayoutProps {
  title: string;
  maturity: dayjs.Dayjs;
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
  borderTopLeftRadius: "medium",
  borderTopRightRadius: "medium",
  height: "3.8rem",
  alignItems: "center",
  justifyContent: "center",
};

function PositionCardLayout({
  title,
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
  const tokenIconElement = (
    <TokenIcon
      token={getTargetUnderlying(zero.target) ?? zero.target}
      protocol={getTickerMetadata(zero.target)?.icon}
      assetType="zeros"
    />
  );

  const [dialogAction, setDialogAction] = useState<"sell" | "redeem" | undefined>(undefined);

  function handleDismissDialog() {
    setDialogAction(undefined);
  }

  return (
    <PositionCardLayout title={`${zero.target} Zeros`} maturity={zero.maturity} {...props}>
      {tokenIconElement}

      <CardRow title="Implied Rate" value={`${zero.impreciseImpliedRate.toFixed(2)}%`} />
      {zero.apy ? <CardRow title={`${zero.target} Current APY`} value={`${zero.apy.toFixed(2)}%`} /> : null}
      <CardRow title="Maturity" value={zero.maturity.format("MMM Do YYYY")} />

      <Flex sx={{ pt: 3, justifyContent: "space-between", alignItems: "center", marginTop: "3.2rem" }}>
        <Text sx={{ fontSize: 1 }}>Balance</Text>
        <Text sx={{ fontSize: 3, fontWeight: "bold" }}>{zero.balance.toFixed(3)}</Text>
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
          tokenIcon={tokenIconElement}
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

  const { data: accruedYield } = useSWR(
    `${claim.address}/accruedYield`,
    () => chainApi.getAccruedYield(claim),
    {
      refreshInterval: ONE_MINUTE_MS,
    }
  );

  function handleDismissDialog() {
    setDialogAction(undefined);
  }

  const tokenIconElement = (
    <TokenIcon
      token={getTargetUnderlying(claim.target) ?? claim.target}
      protocol={getTickerMetadata(claim.target)?.icon}
      assetType="claims"
    />
  );

  return (
    <PositionCardLayout title={`${claim.target} Claims`} maturity={claim.maturity} {...props}>
      {tokenIconElement}

      <CardRow title="Implied Rate" value={`${claim.impreciseImpliedRate.toFixed(2)}%`} />
      {claim.apy ? (
        <CardRow title={`${claim.target} Current APY`} value={`${claim.apy.toFixed(2)}%`} />
      ) : null}
      <CardRow title="Maturity" value={claim.maturity.format("MMM Do YYYY")} />

      <Flex sx={{ pt: 3, justifyContent: "space-between", alignItems: "center", marginTop: "3.2rem" }}>
        <Text sx={{ fontSize: 1 }}>Balance</Text>
        <Text sx={{ fontSize: 3, fontWeight: "bold" }}>{claim.balance.toFixed(3)}</Text>
      </Flex>

      <Flex
        sx={{
          mx: "-0.8rem",
          mt: 5,
          p: 2,
          justifyContent: "space-between",
          alignItems: "center",
          backgroundColor: lighten("green", 0.4),
          borderRadius: "small",
          fontSize: "1",
        }}
      >
        <Text sx={{ fontWeight: "body" }}>Accrued Yield</Text>
        <Text sx={{ fontWeight: "bold" }}>{`${accruedYield?.toFixed(2)} ${claim.underlying}`}</Text>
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
        <SellClaimDialog
          claim={claim}
          isOpen={dialogAction === "sell"}
          onDismiss={handleDismissDialog}
          tokenIcon={tokenIconElement}
        />
      )}
      {dialogAction === "collect" && (
        <CollectClaimDialog
          claim={claim}
          isOpen={dialogAction === "collect"}
          onDismiss={handleDismissDialog}
          tokenIcon={tokenIconElement}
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
