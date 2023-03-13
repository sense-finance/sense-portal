/** @jsxImportSource theme-ui */
import { useState, ReactNode, PropsWithChildren, FC } from "react";
import BigNumber from "bignumber.js";
import { Flex, Text, ThemeUIStyleObject } from "theme-ui";
import * as Menu from "@radix-ui/react-dropdown-menu";
import Link from "next/link";

import Tooltip from "@/components/Tooltip";
import AddDialog from "@/components/pool/AddDialog";
import RemoveDialog from "@/components/pool/RemoveDialog";
import MigrateDialog from "@/components/pool/MigrateDialog";
import PTDialog from "@/components/portfolio/PTDialog";
import SellYTDialog from "@/components/portfolio/SellYTDialog";
import CollectYTDialog from "@/components/portfolio/CollectYTDialog";
import DepositDialog from "@/components/pool/DepositDialog";
import RedeemDialog from "@/components/pool/RedeemDialog";
import Icon from "@/components/Icon";
import * as Dialog from "@/components/Dialog";
import { DialogProps } from "@/components/pool/Shared";
import { useIsSeriesSettled } from "@/lib/hooks";
import { dayjs } from "@/lib/dayjs";
import { RLV, Pool, PT, SeriesInitialized, YT } from "@/types/models";
import { doNothing, getSeriesId } from "@/lib/utils";
import { getRatesDetailPath } from "@/lib/router";
import { DEPRECATED_ADAPTERS, DEPRECATED_SERIES, PAUSED_ADAPTERS } from "@/lib/constants";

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
    <Menu.Root>
      <Menu.Trigger
        sx={{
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
      </Menu.Trigger>
      <Menu.Content sx={{ variant: "popover.primary", minWidth: "10rem" }}>{children}</Menu.Content>
    </Menu.Root>
  );
}

interface ManageDropdownItemProps extends PropsWithChildren<Menu.DropdownMenuItemProps> {
  sx?: ThemeUIStyleObject;
}

export function ManageDropdownItem({ children, ...props }: ManageDropdownItemProps): JSX.Element {
  return (
    <Menu.Item sx={{ variant: "popover.item.primary" }} {...props}>
      {children}
    </Menu.Item>
  );
}

const menuItemStyles = { variant: "popover.item.primary" };

interface PTPositionActionProps {
  pt: PT;
  hideBuy?: boolean;
  sx?: ThemeUIStyleObject;
}

export function PTPositionAction({ pt, hideBuy, ...props }: PTPositionActionProps): JSX.Element {
  const [dialogAction, setDialogAction] = useState<"exit" | "redeem" | undefined>(undefined);

  const now = dayjs();
  const isMatured = now.unix() >= pt.series.maturity.unix();

  const { isSettled: isSeriesSettled } = useIsSeriesSettled(pt.series);
  const isRedeemable = isMatured && isSeriesSettled;

  function handleOpenChange() {
    setDialogAction(undefined);
  }

  return (
    <Flex
      sx={{
        flex: "1 1 auto",
        alignItems: "flex-end",
        justifyContent: "center",
      }}
      {...props}
    >
      <ManageDropdown>
        {!isMatured && !hideBuy ? (
          <Link
            href={getRatesDetailPath(pt.series.targetName, {
              action: "short",
              maturity: pt.series.maturity.unix(),
            })}
          >
            <ManageDropdownItem onSelect={doNothing}>Buy</ManageDropdownItem>
          </Link>
        ) : null}
        {!isMatured ? (
          <ManageDropdownItem onSelect={() => setDialogAction("exit")}>Exit Now</ManageDropdownItem>
        ) : null}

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
      <Dialog.Root open={dialogAction !== null} onOpenChange={handleOpenChange}>
        {dialogAction && <PTDialog action={dialogAction} pt={pt} />}
      </Dialog.Root>
    </Flex>
  );
}

interface YTPositionActionProps {
  yt: YT;
  hideBuy?: boolean;
  sx?: ThemeUIStyleObject;
}

export function YTPositionAction({ yt, hideBuy, ...props }: YTPositionActionProps): JSX.Element {
  const [dialogAction, setDialogAction] = useState<"sell" | "collect" | null>(null);
  const now = dayjs();
  const isMatured = now.unix() >= yt.series.maturity.unix();

  const { isSettled: isSeriesSettled } = useIsSeriesSettled(yt.series);
  const isWaitingForSettlement = isMatured && !isSeriesSettled;

  function handleOpenChange() {
    setDialogAction(null);
  }

  const isPausedAdapter = PAUSED_ADAPTERS.includes(yt.series.adapter.toLowerCase());
  const isDeprecatedAdapter = DEPRECATED_ADAPTERS.includes(yt.series.adapter.toLowerCase());
  const isDeprecatedSeries = DEPRECATED_SERIES.includes(getSeriesId(yt.series));
  const isDeprecated = isDeprecatedAdapter || isDeprecatedSeries;
  return (
    <Flex
      sx={{
        flex: "1 1 auto",
        justifyContent: "center",
      }}
      {...props}
    >
      {!isPausedAdapter && (
        <ManageDropdown>
          {!isMatured && !hideBuy && !isDeprecated && (
            <Link
              href={getRatesDetailPath(yt.series.targetName, {
                action: "long",
                maturity: yt.series.maturity.unix(),
              })}
            >
              <ManageDropdownItem onSelect={doNothing}>Buy</ManageDropdownItem>
            </Link>
          )}
          {!isMatured && (
            <ManageDropdownItem onSelect={() => setDialogAction("sell")}>Sell on Space</ManageDropdownItem>
          )}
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
      )}

      <Dialog.Root open={dialogAction === "sell"} onOpenChange={handleOpenChange}>
        {dialogAction === "sell" && <SellYTDialog yt={yt} />}
      </Dialog.Root>

      <Dialog.Root open={dialogAction === "collect"} onOpenChange={handleOpenChange}>
        {dialogAction === "collect" && <CollectYTDialog yt={yt} />}
      </Dialog.Root>
    </Flex>
  );
}

type PoolAction = "add" | "remove" | "migrate";
function getDialogByPoolAction(action: PoolAction): FC<DialogProps & Dialog.ContentProps> {
  switch (action) {
    case "add":
      return AddDialog;
    case "remove":
      return RemoveDialog;
    case "migrate":
      return MigrateDialog;
  }
}

export function PoolDropdown({ pool, series, ...props }: Omit<DialogProps, "onDismiss">): JSX.Element {
  const [openDialog, setOpenDialog] = useState<PoolAction | null>(null);

  const isMatured = series.maturity.isBefore(dayjs());
  const isPausedAdapter = PAUSED_ADAPTERS.includes(series.adapter.toLowerCase());
  const isDeprecatedAdapter = DEPRECATED_ADAPTERS.includes(series.adapter.toLowerCase());
  const isDeprecatedSeries = DEPRECATED_SERIES.includes(getSeriesId(series));
  const isDeprecated = isDeprecatedAdapter || isDeprecatedSeries;
  const canAddLiquidity = !isMatured && !isDeprecated;
  const handleOpenChange = () => setOpenDialog(null);
  const handleSelect = (action: PoolAction | null) => setOpenDialog(action);

  const DialogContent = openDialog && getDialogByPoolAction(openDialog);

  return (
    <Flex
      sx={{
        flex: "1 1 auto",
        justifyContent: "center",
      }}
      {...props}
    >
      {!isPausedAdapter && (
        <ManageDropdown>
          {canAddLiquidity && (
            <ManageDropdownItem onSelect={() => handleSelect("add")}>Add Liquidity</ManageDropdownItem>
          )}

          <ManageDropdownItem onSelect={() => handleSelect("remove")}>Remove Liquidity</ManageDropdownItem>

          <ManageDropdownItem onSelect={() => handleSelect("migrate")}>Migrate Liquidity</ManageDropdownItem>
        </ManageDropdown>
      )}

      <Dialog.Root open={openDialog !== null} onOpenChange={handleOpenChange}>
        {DialogContent && <DialogContent pool={pool} series={series} />}
      </Dialog.Root>
    </Flex>
  );
}

type RLVAction = "deposit" | "redeem";
function getDialogByARAction(action: RLVAction): FC<DialogProps & Dialog.ContentProps> {
  switch (action) {
    case "deposit":
      return DepositDialog;
    case "redeem":
      return RedeemDialog;
  }
}

interface RLVDropdownProps {
  pool: Pool & { tvl?: BigNumber; rlv: RLV };
  series: SeriesInitialized;
  sx?: ThemeUIStyleObject;
}

export function RLVDropdown({ pool, series, ...props }: RLVDropdownProps): JSX.Element {
  const [openDialog, setOpenDialog] = useState<RLVAction | null>(null);

  const isDeprecatedAdapter = DEPRECATED_ADAPTERS.includes(series.adapter.toLowerCase());
  const isPausedAdapter = PAUSED_ADAPTERS.includes(series.adapter.toLowerCase());
  const isDeprecatedSeries = DEPRECATED_SERIES.includes(getSeriesId(series));
  const isDeprecated = isDeprecatedAdapter || isDeprecatedSeries;
  const handleOpenChange = () => setOpenDialog(null);
  const handleSelect = (action: RLVAction | null) => setOpenDialog(action);

  const DialogContent = openDialog && getDialogByARAction(openDialog);

  return (
    <Flex
      sx={{
        flex: "1 1 auto",
        justifyContent: "center",
      }}
      {...props}
    >
      {!isPausedAdapter && (
        <ManageDropdown>
          {!isDeprecated && (
            <ManageDropdownItem onSelect={() => handleSelect("deposit")}>Add Liquidity</ManageDropdownItem>
          )}

          <ManageDropdownItem onSelect={() => handleSelect("redeem")}>Remove Liquidity</ManageDropdownItem>
        </ManageDropdown>
      )}

      <Dialog.Root open={openDialog !== null} onOpenChange={handleOpenChange}>
        {DialogContent && <DialogContent pool={pool} series={series} />}
      </Dialog.Root>
    </Flex>
  );
}

export function FullValueTooltip({
  value,
  hide,
  children,
  ...props
}: PropsWithChildren<{ value?: BigNumber; hide?: boolean; alignRight?: boolean }>): JSX.Element {
  return (
    <Tooltip
      sx={{ variant: "tooltips.small" }}
      content={value?.toFormat(16)}
      open={hide === true || value === undefined ? false : undefined}
      {...props}
    >
      {children}
    </Tooltip>
  );
}

interface RLVMaturityInfoProps {
  isCooldown: boolean;
  phaseEndDate: dayjs.Dayjs;
}

export function RLVMaturityInfo({ isCooldown, phaseEndDate }: RLVMaturityInfoProps): JSX.Element {
  return (
    <div>
      <Text
        sx={{
          display: "inline-block",
          mt: -1,
          mb: 1,
          color: "neutral",
          fontSize: 1,
          fontWeight: "body",
        }}
      >
        {isCooldown
          ? phaseEndDate.isAfter(dayjs())
            ? `Cooldown ends ${phaseEndDate.fromNow()}`
            : "Awaiting next roll"
          : phaseEndDate.fromNow()}
      </Text>
    </div>
  );
}
