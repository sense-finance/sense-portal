/** @jsxImportSource theme-ui */
import { PropsWithChildren, ReactNode } from "react";
import { Flex, Text, ThemeUIStyleObject, Image, Grid, Box } from "theme-ui";
import Link from "next/link";

import TokenIcon from "@/components/TokenIcon";
import {
  ClaimPositionAction,
  LPPositionAction,
  ZeroPositionAction,
  HighlightData,
  FullValueTooltip,
} from "@/components/portfolio/Shared";
import { Zero, Claim, LPShare } from "@/types/models";
import WithTooltip from "@/components/WithTooltip";
import ExternalLink from "@/components/ExternalLink";
import { dayjs } from "@/lib/dayjs";
import { getNetwork } from "@/lib/network";
import { getTargetUnderlying, getTickerMetadata, smallValueFormat, timeTil } from "@/lib/utils";

interface PositionCardLayoutProps {
  title: string;
  maturity: dayjs.Dayjs;
  target: string;
  assetType?: "zero" | "claim";
}

interface PositionCardProps {
  sx?: ThemeUIStyleObject;
}

interface ZeroCardProps extends PositionCardProps {
  hideBuy?: boolean;
  zero: Zero;
}

interface ClaimCardProps extends PositionCardProps {
  hideBuy?: boolean;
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
  value: ReactNode;
  sx?: ThemeUIStyleObject;
}

function CardData({ title, value, ...props }: CardDataProps): JSX.Element {
  return (
    <Flex sx={{ flexDirection: "column" }} {...props}>
      <Text variant="caps" sx={{ fontSize: 0, color: "positionGray" }}>
        {title}
      </Text>
      <Text sx={{ fontSize: 2, display: "block", mt: 1, fontWeight: "bold" }}>{value}</Text>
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
    <Flex sx={{ flexDirection: "column", flexBasis: ["32rem", "34rem"] }} {...props}>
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
          flex: "1 1 0%",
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
          <Flex sx={{ justifyContent: "center", pt: 2 }}>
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

export function ZeroCard({ zero, hideBuy, ...props }: PropsWithChildren<ZeroCardProps>): JSX.Element {
  const { targetName, underlyingName } = zero.series;
  return (
    <PositionCardLayout
      target={targetName}
      title={`${targetName} Zeros`}
      assetType="zero"
      maturity={zero.series.maturity}
      {...props}
    >
      <Grid columns={[1, 2]} sx={cardSectionStyle}>
        <CardData
          title={
            <WithTooltip
              content={`Maturity is the date (00:00 UTC) that a Zero matures. After this point, you'll be able to burn Zeros and redeem ${targetName} from Sense.`}
            >
              Maturity
            </WithTooltip>
          }
          value={zero.series.maturity.format("MMM Do, YYYY")}
        />
        <CardData
          title={
            <WithTooltip
              content={`Cost basis is the amount of total ${underlyingName} that was spent to acquire ${zero.balance} ${targetName} Zeros.`}
            >
              Cost Basis
            </WithTooltip>
          }
          value={
            <FullValueTooltip value={zero.costBasis}>
              <span>
                {zero.costBasis.toFormat(3)} {underlyingName}
              </span>
            </FullValueTooltip>
          }
        />
        <CardData
          title="Balance"
          value={<FullValueTooltip value={zero.balance}>{zero.balance.toFormat(3)}</FullValueTooltip>}
        />
        <CardData
          title={
            <WithTooltip
              content={
                <>
                  This is the APY implied by the current market price of the zero.{" "}
                  <ExternalLink href="https://docs.sense.finance/litepaper/#zeros-valuation">
                    Learn more about implied APYs.
                  </ExternalLink>
                </>
              }
            >
              {targetName} Future Implied APY
            </WithTooltip>
          }
          value={`${zero.impliedApy.toFixed(2)}%`}
        />
      </Grid>

      <Box sx={cardSectionStyle}>
        <HighlightData
          title={
            <WithTooltip
              content={`The instantaneous valuation of your ${targetName} Zero balance. It may seem lower than usual when the series is mature but not yet settled.`}
            >
              Current Position
            </WithTooltip>
          }
          body={
            <FullValueTooltip value={zero.position}>
              <span>
                {zero.position.toFormat(3)} {underlyingName}
              </span>
            </FullValueTooltip>
          }
          info={
            <>
              Profit / Loss:{" "}
              <Text sx={{ color: "text", pl: 1 }}>
                <WithTooltip
                  content={`Performance of your ${targetName} Zero balance since you were last flat.`}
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
              content={`The amount of value returned from redeeming ${targetName} Zeros on or after its maturity ${zero.series.maturity.format(
                "MMM Do, YYYY"
              )}.`}
            >
              Future Position
            </WithTooltip>
          }
          body={
            <FullValueTooltip value={zero.futurePosition}>
              <span>
                {zero.futurePosition.toFormat(3)} {underlyingName}
              </span>
            </FullValueTooltip>
          }
        />
      </Box>

      <ZeroPositionAction zero={zero} hideBuy={hideBuy} />
    </PositionCardLayout>
  );
}

export function ClaimCard({ claim, hideBuy, ...props }: PropsWithChildren<ClaimCardProps>): JSX.Element {
  const { targetName, underlyingName } = claim.series;
  return (
    <PositionCardLayout
      target={targetName}
      title={`${targetName} Claims`}
      assetType="claim"
      maturity={claim.series.maturity}
      {...props}
    >
      <Grid columns={[1, 2]} sx={cardSectionStyle}>
        <CardData
          title={
            <WithTooltip content="Maturity is the date (00:00 UTC) that a Claim matures, after which no more potential yield will accrue to the Claims. After this point, you'll be able to Collect any remaining accrued yield.">
              Maturity
            </WithTooltip>
          }
          value={claim.series.maturity.format("MMM Do, YYYY")}
        />
        <CardData
          title={
            <WithTooltip
              content={`Cost basis is the amount of total ${underlyingName} that was spent to acquire ${claim.balance} ${targetName} Claims, minus any past yield collected from the position.`}
            >
              Cost Basis
            </WithTooltip>
          }
          value={
            <FullValueTooltip value={claim.costBasis}>
              <span>
                {claim.costBasis.toFormat(3)} {underlyingName}
              </span>
            </FullValueTooltip>
          }
        />
        <CardData
          title="Balance"
          value={<FullValueTooltip value={claim.balance}>{claim.balance.toFixed(3)}</FullValueTooltip>}
        />
        <CardData
          title={`${targetName} Current APY`}
          value={claim.apy ? `${claim.apy.toFixed(2)}%` : "N/A"}
        />
        <CardData
          title={
            <WithTooltip
              content={
                <>
                  This is the APY implied by the current market price of the zero.{" "}
                  <ExternalLink href="https://docs.sense.finance/litepaper/#zeros-valuation">
                    Learn more about implied APYs.
                  </ExternalLink>
                </>
              }
            >
              {targetName} Future Implied APY
            </WithTooltip>
          }
          value={`${claim.impliedApy.toFixed(2)}%`}
        />
        <CardData
          title={
            <WithTooltip
              content={`The amount of past yield that can be collected from your entire ${targetName} Claim balance right now. In other words, it's the accrued yield since the last time you collected.`}
            >
              Accrued Past Yield
            </WithTooltip>
          }
          value={
            <FullValueTooltip value={claim.accruedPastYield}>
              {claim.accruedPastYield.toFormat(3)}
            </FullValueTooltip>
          }
        />
      </Grid>

      <Box sx={cardSectionStyle}>
        <HighlightData
          title={
            <WithTooltip content={`The instantaneous valuation of your ${targetName} Claim balance.`}>
              Current Position
            </WithTooltip>
          }
          body={
            <FullValueTooltip value={claim.accruedPastYield}>
              <span>
                {claim.position.toFormat(3)} {underlyingName}
              </span>
            </FullValueTooltip>
          }
          info={
            <>
              Profit / Loss:{" "}
              <Text sx={{ color: "text", pl: 1 }}>
                <WithTooltip
                  content={`Performance of your ${targetName} Claim balance since you were last flat.`}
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
                  The amount of estimated future yield that can be collected from your entire {targetName}{" "}
                  Claim balance on or after its maturity ({claim.series.maturity.format("MMM Do YYY")}), minus
                  any past yield collected from the position.
                  <br />
                  <br />
                  NOTE: This is just an estimation. We assume that the {targetName} APY is held constant at{" "}
                  {claim.apy?.toFixed(6)}% until the Claim’s maturity (
                  {claim.series.maturity.format("MMM Do, YYYY")}
                  ).
                </>
              }
            >
              Future Position (Estimated)
            </WithTooltip>
          }
          body={
            <FullValueTooltip value={claim.accruedPastYield}>
              <span>
                {claim.futurePosition.toFixed(3)} {underlyingName}
              </span>
            </FullValueTooltip>
          }
        />
      </Box>

      <ClaimPositionAction claim={claim} hideBuy={hideBuy} />
    </PositionCardLayout>
  );
}

export function PoolPositionCard({
  position,
  ...props
}: PropsWithChildren<PoolPositionCardProps>): JSX.Element {
  const { targetName, underlyingName } = position.series;
  return (
    <PositionCardLayout
      target={targetName}
      assetType="zero"
      title={`${targetName} Space LP Shares`}
      maturity={position.series.maturity}
      {...props}
    >
      <Grid columns={[1, 2]} sx={cardSectionStyle}>
        <CardData
          title={
            <WithTooltip
              content={`Maturity is the date (00:00 UTC) that Spaces' Zeros mature, after which Space LPs can exit their liquidity position with principal protection in ${underlyingName} terms.`}
            >
              Maturity
            </WithTooltip>
          }
          value={position.series.maturity.format("MMM Do, YYYY")}
        />
        <CardData
          title="Balance"
          value={<FullValueTooltip value={position.balance}>{position.balance.toFormat(3)}</FullValueTooltip>}
        />
        <CardData
          title={
            <WithTooltip content={`Your relative liquidity contribution to the ${targetName} Space Pool`}>
              Share
            </WithTooltip>
          }
          value={<FullValueTooltip value={position.share}>{position.share.toFixed(6)}%</FullValueTooltip>}
        />
        <CardData
          title={
            <WithTooltip
              content={`Cost basis is the amount of total ${underlyingName} that was spent to acquire ${position.share.toFixed(
                6
              )}% of ${targetName} Space LP liquidity`}
            >
              Cost Basis
            </WithTooltip>
          }
          value={
            <FullValueTooltip value={position.costBasis}>
              {position.costBasis.toFormat(3)} {underlyingName}
            </FullValueTooltip>
          }
        />
      </Grid>

      <Box sx={cardSectionStyle}>
        <HighlightData
          title={
            <WithTooltip
              content={`The instantaneous valuation of your ${targetName} Space LP liquidity share.`}
            >
              Market Value
            </WithTooltip>
          }
          body={
            <FullValueTooltip value={position.position}>
              {position.position.toFormat(3)} {underlyingName}
            </FullValueTooltip>
          }
          info={
            position.profitAndLoss ? (
              <>
                Profit / Loss:{" "}
                <Text sx={{ color: "text", pl: 1 }}>
                  <WithTooltip
                    content={`Performance of your ${targetName} Space LP liquidity share since you were last flat.`}
                  >
                    {smallValueFormat(position.profitAndLoss, 3)}% in {underlyingName} terms
                  </WithTooltip>
                </Text>
              </>
            ) : null
          }
        />
      </Box>
      <LPPositionAction lpshare={position} />
    </PositionCardLayout>
  );
}
