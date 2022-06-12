/** @jsxImportSource theme-ui */
import { useState, FC, ReactNode, PropsWithChildren } from "react";
import BigNumber from "bignumber.js";
import { Menu, MenuList, MenuButton, MenuItem, MenuItemProps } from "@reach/menu-button";
import { Flex, Text, ThemeUIStyleObject } from "theme-ui";
import Link from "next/link";

import Tooltip from "@/components/Tooltip";
import AddDialog from "@/components/pool/AddDialog";
import RemoveDialog from "@/components/pool/RemoveDialog";
import PTDialog from "@/components/portfolio/PTDialog";
import SellYTDialog from "@/components/portfolio/SellYTDialog";
import CollectYTDialog from "@/components/portfolio/CollectYTDialog";
import Icon from "@/components/Icon";
import { DialogProps } from "@/components/pool/Shared";
import { useIsSeriesSettled } from "@/lib/hooks";
import { dayjs } from "@/lib/dayjs";
import { PT, YT, LPShare } from "@/types/models";
import { doNothing } from "@/lib/utils";
import { getRatesDetailPath } from "@/lib/router";
import { DEPRECATED_ADAPTERS } from "@/lib/constants";

const menuItemStyles = { variant: "popover.item.primary" };

const cardSectionStyle: ThemeUIStyleObject = {
  pt: 5,
  flex: "1 1 auto",
};

interface HighlightDataProps {
  title?: ReactNode;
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

interface ManageDropdownItemProps extends MenuItemProps {
  sx?: ThemeUIStyleObject;
}

export function ManageDropdownItem({ children, ...props }: ManageDropdownItemProps): JSX.Element {
  return (
    <MenuItem sx={{ variant: "popover.item.primary" }} {...props}>
      {children}
    </MenuItem>
  );
}

interface PTPositionActionProps {
  pt: PT;
  hideBuy?: boolean;
  sx?: ThemeUIStyleObject;
}

export function PTPositionAction({ pt, hideBuy, ...props }: PTPositionActionProps): JSX.Element {
  const [dialogAction, setDialogAction] = useState<"sell" | "redeem" | undefined>(undefined);

  const now = dayjs();
  const isMatured = now.unix() >= pt.series.maturity.unix();

  const { isSettled: isSeriesSettled } = useIsSeriesSettled(pt.series);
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
            href={getRatesDetailPath(pt.series.targetName, {
              action: "short",
              maturity: pt.series.maturity.unix(),
            })}
          >
            <ManageDropdownItem onSelect={doNothing}>Buy</ManageDropdownItem>
          </Link>
        )}
        <ManageDropdownItem onSelect={() => setDialogAction("sell")}>Sell on Space</ManageDropdownItem>

        {!isRedeemable ? (
          <Tooltip
            side="right"
            content={`Once the series is settled, you'll be able to use your ${pt.series.targetName} Principal Tokens to redeem ${pt.series.targetName}. Please check again in a few hours.`}
          >
            <ManageDropdownItem
              disabled
              onSelect={() => setDialogAction("redeem")}
              sx={{ ...menuItemStyles, color: "neutral", "&:hover": { backgroundColor: "transparent" } }}
            >
              Redeem at Maturity
            </ManageDropdownItem>
          </Tooltip>
        ) : (
          <ManageDropdownItem onSelect={() => setDialogAction("redeem")}>Redeem</ManageDropdownItem>
        )}
      </ManageDropdown>

      {/* TODO: Dialog manager. We must optionally render the dialogs, they
        are continuously making calls when rendered, but we want them to
        render nicely on enter and exit. */}
      {dialogAction && (
        <PTDialog action={dialogAction} pt={pt} isOpen={!!dialogAction} onDismiss={handleDismissDialog} />
      )}
    </Flex>
  );
}

interface YTPositionActionProps {
  yt: YT;
  hideBuy?: boolean;
  sx?: ThemeUIStyleObject;
}

export function YTPositionAction({ yt, hideBuy, ...props }: YTPositionActionProps): JSX.Element {
  const [dialogAction, setDialogAction] = useState<"sell" | "collect" | undefined>(undefined);
  const now = dayjs();
  const isMatured = now.unix() >= yt.series.maturity.unix();

  const { isSettled: isSeriesSettled } = useIsSeriesSettled(yt.series);
  const isWaitingForSettlement = isMatured && !isSeriesSettled;

  function handleDismissDialog() {
    setDialogAction(undefined);
  }

  const isDeprecatedAdapter = DEPRECATED_ADAPTERS.includes(yt.series.adapter.toLowerCase());

  return (
    <Flex
      sx={{
        ...cardSectionStyle,
        justifyContent: "center",
      }}
      {...props}
    >
      <ManageDropdown>
        {!isMatured && !hideBuy && !isDeprecatedAdapter && (
          <Link
            href={getRatesDetailPath(yt.series.targetName, {
              action: "long",
              maturity: yt.series.maturity.unix(),
            })}
          >
            <ManageDropdownItem onSelect={doNothing}>Buy</ManageDropdownItem>
          </Link>
        )}
        {!isMatured && <ManageDropdownItem onSelect={() => setDialogAction("sell")}>Sell</ManageDropdownItem>}
        {isWaitingForSettlement ? (
          <Tooltip
            side="right"
            content={`Once the series is settled, you'll be able to collect your YT balance. Please check again in a few hours.`}
          >
            <ManageDropdownItem
              disabled
              onSelect={() => setDialogAction("collect")}
              sx={{ ...menuItemStyles, color: "neutral" }}
            >
              Collect
            </ManageDropdownItem>
          </Tooltip>
        ) : (
          <ManageDropdownItem onSelect={() => setDialogAction("collect")}>Collect</ManageDropdownItem>
        )}
      </ManageDropdown>

      {dialogAction === "sell" && (
        <SellYTDialog yt={yt} isOpen={dialogAction === "sell"} onDismiss={handleDismissDialog} />
      )}

      {dialogAction === "collect" && (
        <CollectYTDialog yt={yt} isOpen={dialogAction === "collect"} onDismiss={handleDismissDialog} />
      )}
    </Flex>
  );
}

interface LPPositionActionProps {
  lpshare: LPShare;
  sx?: ThemeUIStyleObject;
}

type Action = "add" | "remove" | "migrate";

function getDialogByName(action: Action): FC<DialogProps> | null {
  switch (action) {
    case "add":
      return AddDialog;
    case "remove":
      return RemoveDialog;
    case "migrate":
      return null;
  }
}

export function PoolDropdown({ pool, series }: Omit<DialogProps, "onDismiss">): JSX.Element {
  const [openDialog, setOpenDialog] = useState<Action | null>(null);

  const isMatured = series.maturity.isBefore(dayjs());
  const isDeprecatedAdapter = DEPRECATED_ADAPTERS.includes(series.adapter.toLowerCase());
  const canAddLiquidity = !isMatured && !isDeprecatedAdapter;

  const handleSelect = (action: Action | null) => setOpenDialog(action);
  const Dialog = openDialog && getDialogByName(openDialog);

  return (
    <div sx={{ width: "14rem", m: "0 auto" }}>
      <ManageDropdown>
        {canAddLiquidity && (
          <ManageDropdownItem onSelect={() => handleSelect("add")}>Add Liquidity</ManageDropdownItem>
        )}
        <ManageDropdownItem onSelect={() => handleSelect("remove")}>Remove Liquidity</ManageDropdownItem>

        <Tooltip side="left" content="Coming Soon!">
          <ManageDropdownItem disabled onSelect={() => handleSelect("migrate")} sx={{ color: "neutral" }}>
            Migrate Liquidity
          </ManageDropdownItem>
        </Tooltip>
      </ManageDropdown>

      {Dialog && <Dialog onDismiss={() => setOpenDialog(null)} pool={pool} series={series} />}
    </div>
  );
}

export function LPPositionAction({ lpshare }: LPPositionActionProps): JSX.Element {
  const { series, poolTvl } = lpshare;

  return <PoolDropdown pool={{ ...series.pool, tvl: poolTvl }} series={series} />;
}

export function FullValueTooltip({
  value,
  hide,
  children,
}: PropsWithChildren<{ value: BigNumber; hide?: boolean }>): JSX.Element {
  return (
    <Tooltip
      sx={{ variant: "tooltips.small" }}
      content={value.toFormat(16)}
      open={hide !== undefined && hide ? false : undefined}
    >
      {children}
    </Tooltip>
  );
}
