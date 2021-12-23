/** @jsxImportSource theme-ui */
import { PropsWithChildren, useState, ReactNode, useReducer } from "react";
import { Flex, Text, ThemeUIStyleObject, Image, Grid, Box, Button } from "theme-ui";
import { Menu, MenuList, MenuButton, MenuItem } from "@reach/menu-button";
import Link from "next/link";

import TokenIcon from "@/components/TokenIcon";
import Tooltip from "@/components/Tooltip";
import ZeroDialog from "@/components/portfolio/ZeroDialog";
import SellClaimDialog from "@/components/portfolio/SellClaimDialog";
import CollectClaimDialog from "@/components/portfolio/CollectClaimDialog";
import PoolDialog from "@/components/pool/PoolDialog";
import { Zero, Claim, LPShare } from "@/types/models";
import WithTooltip from "@/components/WithTooltip";
import { dayjs } from "@/lib/dayjs";
import { getNetwork } from "@/lib/network";
import { usePool, useIsSeriesSettled } from "@/lib/hooks";
import { getTargetUnderlying, getTickerMetadata, smallValueFormat, timeTil, doNothing } from "@/lib/utils";

const menuItemStyles = { variant: "popover.item.primary" };

interface PositionCardLayoutProps {
  title: string;
  maturity: dayjs.Dayjs;
  target: string;
  assetType: "zero" | "claim";
}

interface PositionCardProps {
  sx?: ThemeUIStyleObject;
}

interface ZeroCardProps extends PositionCardProps {
  showBuy?: boolean;
  zero: Zero;
}

interface ClaimCardProps extends PositionCardProps {
  showBuy?: boolean;
  claim: Claim;
}

interface PoolPositionCardProps extends PositionCardProps {
  position: LPShare;
}

const cardSectionStyle: ThemeUIStyleObject = {
  mt: 3,
  pt: 3,
  borderTop: "0.1rem solid",
  borderColor: "muted",
};

interface CardDataProps {
  title: ReactNode;
  value: string | number;
  sx?: ThemeUIStyleObject;
}

function CardData({ title, value, ...props }: CardDataProps): JSX.Element {
  return (
    <Flex sx={{ flexDirection: "column" }} {...props}>
      <Text sx={{ fontSize: 1, color: "positionGray", textTransform: "capitalize" }}>{title}</Text>
      <Text sx={{ fontSize: 2, display: "block", mt: 1, fontWeight: "bold" }}>{value}</Text>
    </Flex>
  );
}

interface HighlightDataProps {
  title: ReactNode;
  body: ReactNode;
  info?: ReactNode;
  sx?: ThemeUIStyleObject;
}

function HighlightData({ title, body, info, ...props }: HighlightDataProps) {
  return (
    <Flex sx={{ flexDirection: "column" }} {...props}>
      <Text variant="caps">{title}</Text>
      <Text sx={{ fontSize: "1.8rem", lineHeight: 2, fontWeight: "bold" }}>{body}</Text>
      {info && (
        <Text sx={{ display: "inline-flex", fontSize: 0, color: "positionGray", fontWeight: "bold" }}>
          {info}
        </Text>
      )}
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
    <Flex sx={{ flexDirection: "column", minWidth: "27.8rem" }} {...props}>
      {isMatured ? (
        <Flex sx={{ backgroundColor: "green", ...maturityIndicatorStyles }}>
          <Image sx={{ mr: 1 }} src="/images/icons/tada.svg" />
          <Text sx={{ fontSize: 0, fontWeight: "bold", textTransform: "uppercase", color: "white" }}>
            Matured
          </Text>
        </Flex>
      ) : (
        <Flex sx={{ backgroundColor: "primary", ...maturityIndicatorStyles }}>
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
              {title}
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
          border: "none",
          width: "100%",
          variant: "buttons.primary",
          fontSize: 2,
        }}
      >
        Manage
      </MenuButton>
      <MenuList sx={{ variant: "popover.primary", minWidth: "10rem" }}>{children}</MenuList>
    </Menu>
  );
}

export function ZeroCard({ zero, showBuy = true, ...props }: PropsWithChildren<ZeroCardProps>): JSX.Element {
  const now = dayjs();
  const isMatured = now.unix() >= zero.maturity.unix();

  const { isSettled: isSeriesSettled } = useIsSeriesSettled(zero.series);
  const isRedeemable = isMatured && isSeriesSettled;

  const [dialogAction, setDialogAction] = useState<"sell" | "redeem" | undefined>(undefined);

  function handleDismissDialog() {
    setDialogAction(undefined);
  }

  return (
    <PositionCardLayout
      target={zero.target}
      title={`${zero.target} Zeros`}
      assetType="zero"
      maturity={zero.maturity}
      {...props}
    >
      <Grid columns="1fr 1fr" sx={cardSectionStyle}>
        <CardData
          title={
            <WithTooltip
              content={`Maturity is the date (00:00 UTC) that a Zero matures. After this point, you'll be able to burn Zeros and redeem ${zero.target} from Sense.`}
            >
              Maturity
            </WithTooltip>
          }
          value={zero.maturity.format("MMM Do, YYYY")}
        />
        <CardData
          title={
            <WithTooltip
              content={`Cost basis is the amount of total ${zero.underlying} that was spent to acquire ${zero.balance} ${zero.target} Zeros.`}
            >
              Cost Basis
            </WithTooltip>
          }
          value={`${zero.costBasis.toFormat(3)} ${zero.underlying}`}
        />
        <CardData
          title={
            <WithTooltip
              content={
                <>
                  The {zero.target} Zero implied future APY at which you&apos;d have to exit your balance to
                  break even since you were last flat.
                  <br />
                  <br />
                  Selling your balance when the position&apos;s implied future APY is above the Break-even APY
                  will incur a loss.
                  <br />
                  <br />
                  As yield accrues, the Break-even APY will automatically increase.
                </>
              }
            >
              Break-Even APY
            </WithTooltip>
          }
          value={`${zero.breakEvenApy.toFormat(3)}%`}
        />
        <CardData title="Balance" value={zero.balance.toFormat(3)} />
      </Grid>

      <Box sx={cardSectionStyle}>
        <HighlightData
          title={
            <WithTooltip
              content={`The instantaneous valuation of your ${zero.target} Claim balance. It may seem lower than usual when the series is mature but not yet settled.`}
            >
              Current Position
            </WithTooltip>
          }
          body={`${zero.position.toFormat(3)} ${zero.underlying}`}
          info={
            <>
              Profit / Loss:{" "}
              <Text sx={{ color: "text", pl: 1 }}>
                <WithTooltip
                  content={`The amount of past yield that can be collected from your entire ${zero.target} Claim balance right now. In other words, it's the unrealized accrued past yield.`}
                >
                  {smallValueFormat(zero.profitAndLoss, 3)}%
                </WithTooltip>
              </Text>
            </>
          }
        />

        <HighlightData
          sx={{ mt: 4 }}
          title={
            <WithTooltip
              content={`The amount of value returned from redeeming ${
                zero.target
              } Zeros on or after its maturity ${zero.maturity.format("MMM Do, YYYY")}.`}
            >
              Future Position
            </WithTooltip>
          }
          body={`${zero.futurePosition.toFormat(3)} ${zero.underlying}`}
        />
      </Box>

      <Flex
        sx={{
          ...cardSectionStyle,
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
              content={`Once the series is settled, you'll be able to use your ${zero.target} Zeros to redeem ${zero.target}. Please check again in a few hours.`}
              sx={{
                width: 7,
                lineHeight: "default",
                borderRadius: "medium",
              }}
            >
              <MenuItem
                disabled
                onSelect={() => setDialogAction("redeem")}
                sx={{ ...menuItemStyles, color: "gray" }}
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
  const { isSettled: isSeriesSettled } = useIsSeriesSettled(claim.series);
  const isWaitingForSettlement = isMatured && !isSeriesSettled;

  function handleDismissDialog() {
    setDialogAction(undefined);
  }

  return (
    <PositionCardLayout
      target={claim.target}
      title={`${claim.target} Claims`}
      assetType="claim"
      maturity={claim.maturity}
      {...props}
    >
      <Grid columns="auto auto" sx={cardSectionStyle}>
        <CardData
          title={
            <WithTooltip content="Maturity is the date (00:00 UTC) that a Claim matures, after which no more potential yield will accrue to the Claims. After this point, you'll be able to Collect any remaining accrued yield.">
              Maturity
            </WithTooltip>
          }
          value={claim.maturity.format("MMM Do, YYYY")}
        />
        <CardData
          title={
            <WithTooltip
              content={`Cost basis is the amount of total ${claim.underlying} that was spent to acquire ${claim.balance} ${claim.target} Claims, minus any past yield collected from the position.`}
            >
              Cost Basis
            </WithTooltip>
          }
          value={`${claim.costBasis.toFormat(3)} ${claim.underlying}`}
        />
        <CardData
          title={
            <WithTooltip
              content={
                <>
                  The {claim.target} Claim implied future APY at which you&apos;d have to exit your balance to
                  break even since you were last flat.
                  <br />
                  <br />
                  Selling your balance when the position&apos;s implied future APY is below the Break-even APY
                  will incur a loss.
                  <br />
                  <br />
                  As yield accrues, the Break-even APY will automatically increase.
                </>
              }
            >
              Break-Even APY
            </WithTooltip>
          }
          value={`${claim.breakEvenApy.toFormat(3)}%`}
        />
        <CardData title="Balance" value={claim.balance.toFixed(3)} />
        <CardData
          title={`${claim.target} Current APY`}
          value={claim.apy ? `${claim.apy.toFixed(2)}%` : "N/A"}
        />
        <CardData
          title={
            <WithTooltip
              content={`The amount of past yield that can be collected from your entire ${claim.target} Claim balance right now. In other words, it's the accrued yield since the last time you collected.`}
            >
              Accrued Past Yield
            </WithTooltip>
          }
          value={claim.accruedPastYield.toFormat(3)}
        />
      </Grid>

      <Box sx={cardSectionStyle}>
        <HighlightData
          title={
            <WithTooltip content={`The instantaneous valuation of your ${claim.target} Claim balance.`}>
              Current Position
            </WithTooltip>
          }
          body={`${claim.position.toFormat(3)} ${claim.underlying}`}
          info={
            <>
              Profit / Loss:{" "}
              <Text sx={{ color: "text", pl: 1 }}>
                <WithTooltip
                  content={`Performance of your ${claim.target} Claim balance since you were last flat.`}
                >
                  {smallValueFormat(claim.profitAndLoss, 3)}%
                </WithTooltip>
              </Text>
            </>
          }
        />

        <HighlightData
          sx={{ mt: 4 }}
          title={
            <WithTooltip
              content={
                <>
                  The amount of estimated future yield that can be collected from your entire {claim.target}{" "}
                  Claim balance on or after its maturity ({claim.maturity.format("MMM Do YYY")}), minus any
                  past yield collected from the position.
                  <br />
                  <br />
                  NOTE: This is is just an estimation. We assume that the {claim.target} APY is held constant
                  at {claim.apy?.toFixed(6)}% until the Claim’s maturity (
                  {claim.maturity.format("MMM Do, YYYY")}).
                </>
              }
            >
              Future Position (Estimated)
            </WithTooltip>
          }
          body={`${claim.futurePosition.toFixed(3)} ${claim.underlying}`}
        />
      </Box>

      <Flex
        sx={{
          ...cardSectionStyle,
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
          {isWaitingForSettlement ? (
            <Tooltip
              side="right"
              content={`Once the series is settled, you'll be able to collect your Claim balance. Please check again in a few hours.`}
              sx={{
                width: 7,
                lineHeight: "default",
                borderRadius: "medium",
              }}
            >
              <MenuItem
                disabled
                onSelect={() => setDialogAction("collect")}
                sx={{ ...menuItemStyles, color: "gray" }}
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

export function PoolPositionCard({
  position,
  ...props
}: PropsWithChildren<PoolPositionCardProps>): JSX.Element {
  const [isDialogOpen, toggleIsDialogOpen] = useReducer((prevIsOpen) => !prevIsOpen, false);
  const { pool } = usePool(position.series);
  return (
    <PositionCardLayout
      target={position.target}
      assetType="claim"
      title={`${position.target} Space LP Shares`}
      maturity={position.maturity}
      {...props}
    >
      <Grid columns="auto auto" sx={{ mt: 3, pt: 3, borderTop: "0.1rem solid", borderColor: "muted" }}>
        <CardData
          title={
            <WithTooltip
              content={`Maturity is the date (00:00 UTC) that Spaces' Zeros mature, after which Space LPs can exit their liquidity position with principal protection in ${position.underlying} terms.`}
            >
              Maturity
            </WithTooltip>
          }
          value={position.maturity.format("MMM Do, YYYY")}
        />
        <CardData title="Balance" value={position.balance.toFormat(3)} />
        <CardData
          title={
            <WithTooltip
              content={`Your relative liquidity contribution to the ${position.target} Space Pool`}
            >
              Share
            </WithTooltip>
          }
          value={`${position.share.toFixed(6)}%`}
        />
        <CardData
          title={
            <WithTooltip
              content={`Cost basis is the amount of total ${
                position.underlying
              } that was spent to acquire ${position.share.toFixed(6)}% of ${
                position.target
              } Space LP liquidity`}
            >
              Cost Basis
            </WithTooltip>
          }
          value={`${position.costBasis.toFormat(3)} ${position.underlying}`}
        />
      </Grid>

      <Box sx={cardSectionStyle}>
        <HighlightData
          sx={{ mt: 4 }}
          title={
            <WithTooltip
              content={`The instantaneous valuation of your ${position.target} Space LP liquidity share.`}
            >
              Market Value
            </WithTooltip>
          }
          body={`${position.position.toFormat(3)} ${position.underlying}`}
          info={
            position.profitAndLoss ? (
              <>
                Profit / Loss:{" "}
                <Text sx={{ color: "text", pl: 1 }}>
                  <WithTooltip
                    content={`Performance of your ${position.target} Space LP liquidity share since you were last flat.`}
                  >
                    {smallValueFormat(position.profitAndLoss, 3)}% in {position.underlying} terms
                  </WithTooltip>
                </Text>
              </>
            ) : null
          }
        />

        <Flex
          sx={{
            ...cardSectionStyle,
            pt: 5,
            justifyContent: "center",
          }}
        >
          <Button
            sx={{
              width: "100%",
              variant: "buttons.primary",
              fontSize: 2,
            }}
            onClick={toggleIsDialogOpen}
          >
            Manage
          </Button>
          {isDialogOpen && pool && (
            <PoolDialog isOpen={isDialogOpen} onDismiss={toggleIsDialogOpen} pool={pool} />
          )}
        </Flex>
      </Box>
    </PositionCardLayout>
  );
}
