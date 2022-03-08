/** @jsxImportSource theme-ui */
import { useState, useReducer, ReactNode, PropsWithChildren } from "react";
import BigNumber from "bignumber.js";
import { Menu, MenuList, MenuButton, MenuItem } from "@reach/menu-button";
import { Flex, Text, ThemeUIStyleObject, Button } from "theme-ui";
import Link from "next/link";

import Tooltip from "@/components/Tooltip";
import PoolDialog from "@/components/pool/PoolDialog";
import ZeroDialog from "@/components/portfolio/ZeroDialog";
import SellClaimDialog from "@/components/portfolio/SellClaimDialog";
import CollectClaimDialog from "@/components/portfolio/CollectClaimDialog";
import Icon from "@/components/Icon";
import { useIsSeriesSettled } from "@/lib/hooks";
import { dayjs } from "@/lib/dayjs";
import { getNetwork } from "@/lib/network";
import { Zero, Claim, LPShare } from "@/types/models";
import { doNothing } from "@/lib/utils";

const menuItemStyles = { variant: "popover.item.primary" };

const cardSectionStyle: ThemeUIStyleObject = {
  pt: 5,
  flex: "1 1 auto",
};

interface HighlightDataProps {
  title: ReactNode;
  body: ReactNode;
  info?: ReactNode;
  sx?: ThemeUIStyleObject;
}

export function HighlightData({ title, body, info, ...props }: HighlightDataProps): JSX.Element {
  return (
    <Flex sx={{ flexDirection: "column" }} {...props}>
      <Text variant="caps" sx={{ color: "neutral", fontSize: 0 }}>
        {title}
      </Text>
      <div sx={{ fontSize: 2, lineHeight: 1.5, fontWeight: "bold", whiteSpace: "nowrap", mt: 1 }}>{body}</div>
      {info && (
        <Text
          sx={{
            display: "inline-flex",
            fontSize: 0,
            color: "neutral",
            fontWeight: "bold",
            whiteSpace: "nowrap",
            mt: 1,
          }}
        >
          {info}
        </Text>
      )}
    </Flex>
  );
}

export function ManageDropdown({ children }: { children: ReactNode }): JSX.Element {
  return (
    <Menu>
      <MenuButton
        sx={{
          border: "none",
          width: "100%",
          variant: "buttons.primaryOutline",
          fontSize: 2,
          display: "inline-flex",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        Manage
        <Icon
          name="chevronDown"
          size="1.2rem"
          sx={{
            ml: 2,
            transition: "transform 0.2s",
            '[aria-expanded="true"] &': { transform: "rotate(180deg)" },
          }}
        />
      </MenuButton>
      <MenuList sx={{ variant: "popover.primary", minWidth: "10rem" }}>{children}</MenuList>
    </Menu>
  );
}

interface ZeroPositionActionProps {
  zero: Zero;
  hideBuy?: boolean;
  sx?: ThemeUIStyleObject;
}

export function ZeroPositionAction({ zero, hideBuy, ...props }: ZeroPositionActionProps): JSX.Element {
  const [dialogAction, setDialogAction] = useState<"sell" | "redeem" | undefined>(undefined);

  const now = dayjs();
  const isMatured = now.unix() >= zero.series.maturity.unix();

  const { isSettled: isSeriesSettled } = useIsSeriesSettled(zero.series);
  const isRedeemable = isMatured && isSeriesSettled;

  function handleDismissDialog() {
    setDialogAction(undefined);
  }

  return (
    <Flex
      sx={{
        ...cardSectionStyle,
        flex: 1,
        alignItems: "flex-end",
        justifyContent: "center",
      }}
      {...props}
    >
      <ManageDropdown>
        {!isMatured && !hideBuy && (
          <Link
            href={`/${getNetwork()}/rates/${
              zero.series.targetName
            }?action=short&maturity=${zero.series.maturity.unix()}`}
          >
            <MenuItem onSelect={doNothing} sx={menuItemStyles}>
              Buy
            </MenuItem>
          </Link>
        )}
        <MenuItem onSelect={() => setDialogAction("sell")} sx={menuItemStyles}>
          Sell on Space
        </MenuItem>

        {!isRedeemable ? (
          <Tooltip
            side="right"
            content={`Once the series is settled, you'll be able to use your ${zero.series.targetName} Principal Tokens to redeem ${zero.series.targetName}. Please check again in a few hours.`}
          >
            <MenuItem
              disabled
              onSelect={() => setDialogAction("redeem")}
              sx={{ ...menuItemStyles, color: "neutral", "&:hover": { backgroundColor: "transparent" } }}
            >
              Redeem at Maturity
            </MenuItem>
          </Tooltip>
        ) : (
          <MenuItem onSelect={() => setDialogAction("redeem")} sx={menuItemStyles}>
            Redeem
          </MenuItem>
        )}
      </ManageDropdown>

      {/* TODO: Dialog manager. We must optionally render the dialogs, they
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
    </Flex>
  );
}

interface ClaimPositionActionProps {
  claim: Claim;
  hideBuy?: boolean;
  sx?: ThemeUIStyleObject;
}

export function ClaimPositionAction({ claim, hideBuy, ...props }: ClaimPositionActionProps): JSX.Element {
  const [dialogAction, setDialogAction] = useState<"sell" | "collect" | undefined>(undefined);
  const now = dayjs();
  const isMatured = now.unix() >= claim.series.maturity.unix();

  const { isSettled: isSeriesSettled } = useIsSeriesSettled(claim.series);
  const isWaitingForSettlement = isMatured && !isSeriesSettled;

  function handleDismissDialog() {
    setDialogAction(undefined);
  }

  return (
    <Flex
      sx={{
        ...cardSectionStyle,
        justifyContent: "center",
      }}
      {...props}
    >
      <ManageDropdown>
        {!isMatured && !hideBuy && (
          <Link
            href={`/${getNetwork()}/rates/${
              claim.series.targetName
            }?action=long&maturity=${claim.series.maturity.unix()}`}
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
        {isWaitingForSettlement ? (
          <Tooltip
            side="right"
            content={`Once the series is settled, you'll be able to collect your Claim balance. Please check again in a few hours.`}
          >
            <MenuItem
              disabled
              onSelect={() => setDialogAction("collect")}
              sx={{ ...menuItemStyles, color: "neutral" }}
            >
              Collect
            </MenuItem>
          </Tooltip>
        ) : (
          <MenuItem onSelect={() => setDialogAction("collect")} sx={menuItemStyles}>
            Collect
          </MenuItem>
        )}
      </ManageDropdown>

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
    </Flex>
  );
}

interface LPPositionActionProps {
  lpshare: LPShare;
  sx?: ThemeUIStyleObject;
}

export function LPPositionAction({ lpshare, ...props }: LPPositionActionProps): JSX.Element {
  const [isDialogOpen, toggleIsDialogOpen] = useReducer((prevIsOpen) => !prevIsOpen, false);
  return (
    <Flex
      sx={{
        ...cardSectionStyle,
        alignItems: "flex-end",
        justifyContent: "center",
      }}
      {...props}
    >
      <Button
        sx={{
          width: "100%",
          variant: "buttons.primaryOutline",
          display: "inline-flex",
          justifyContent: "center",
          fontSize: 2,
        }}
        onClick={toggleIsDialogOpen}
      >
        Manage
      </Button>
      {isDialogOpen && lpshare.series.pool && (
        <PoolDialog
          isOpen={isDialogOpen}
          onDismiss={toggleIsDialogOpen}
          pool={{ ...lpshare.series.pool, tvl: lpshare.poolTvl }}
          series={lpshare.series}
        />
      )}
    </Flex>
  );
}

export function FullValueTooltip({ value, children }: PropsWithChildren<{ value: BigNumber }>): JSX.Element {
  return (
    <Tooltip sx={{ variant: "tooltips.small" }} content={value.toFormat(16)}>
      {children}
    </Tooltip>
  );
}
