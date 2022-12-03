/** @jsxImportSource theme-ui */
import { PropsWithChildren, ReactNode } from "react";
import { Flex, Text, ThemeUIStyleObject, Grid, Box } from "theme-ui";
import Link from "next/link";

import TokenIcon from "@/components/TokenIcon";
import Icon from "@/components/Icon";
import {
  YTPositionAction,
  PTPositionAction,
  HighlightData,
  FullValueTooltip,
  PoolDropdown,
} from "@/components/portfolio/Shared";
import { PT, YT, LPShare, SeriesWithPool } from "@/types/models";
import WithTooltip from "@/components/WithTooltip";
import { dayjs } from "@/lib/dayjs";
import {
  bigNumberKFormat,
  formatExtremeNumber,
  getTargetUnderlying,
  getTickerMetadata,
  smallValueFormat,
  timeTil,
} from "@/lib/utils";
import { getRatesDetailPath } from "@/lib/router";
import { DEPRECATED_ADAPTERS, MATURITY_FORMAT } from "@/lib/constants";
import Obfuscate from "@/components/Obfuscate";
import { ErrorBoundary } from "@/components/ErrorBoundary";

interface PositionCardLayoutProps {
  title: string;
  maturity: dayjs.Dayjs;
  series: SeriesWithPool;
  assetType?: "pt" | "yt";
}

interface PositionCardProps {
  sx?: ThemeUIStyleObject;
}

interface PTCardProps extends PositionCardProps {
  hideBuy?: boolean;
  pt: PT;
}

interface YTCardProps extends PositionCardProps {
  hideBuy?: boolean;
  yt: YT;
}

interface PoolPositionCardProps extends PositionCardProps {
  position: LPShare;
}

const cardSectionStyle: ThemeUIStyleObject = {
  mt: 3,
  pt: 3,
  borderTop: "0.1rem solid",
  borderColor: "border",
};

interface CardDataProps {
  title: ReactNode;
  value: ReactNode;
  sx?: ThemeUIStyleObject;
}

function CardData({ title, value, ...props }: CardDataProps): JSX.Element {
  return (
    <Flex sx={{ flexDirection: "column" }} {...props}>
      <Text variant="caps" sx={{ fontSize: 0, color: "neutral" }}>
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
  color: "background",
};

function PositionCardLayout({
  title,
  series,
  assetType,
  maturity,
  children,
  ...props
}: PropsWithChildren<PositionCardLayoutProps>): JSX.Element {
  const now = dayjs();
  const isMatured = now.unix() >= maturity.unix();

  const target = series.targetName;
  const isDeprecatedAdapter = DEPRECATED_ADAPTERS.includes(series.adapter.toLowerCase());

  return (
    <ErrorBoundary>
      <Flex sx={{ flexDirection: "column", flexBasis: ["32rem", "34rem"] }} {...props}>
        {isMatured ? (
          <Flex
            sx={{ backgroundColor: isDeprecatedAdapter ? "warning" : "success", ...maturityIndicatorStyles }}
          >
            <Icon name="tada" size={"1.6rem"} />
            <Text
              sx={{ pl: 2, fontSize: 0, fontWeight: "bold", textTransform: "uppercase", color: "background" }}
            >
              Matured
            </Text>
          </Flex>
        ) : (
          <Flex
            sx={{ backgroundColor: isDeprecatedAdapter ? "warning" : "primary", ...maturityIndicatorStyles }}
          >
            <Icon name="clock" size={"1.6rem"} />
            <Text
              sx={{ pl: 2, fontSize: 0, fontWeight: "bold", textTransform: "uppercase", color: "background" }}
            >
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
            backgroundColor: "background",
          }}
        >
          <Flex sx={{ justifyContent: "center" }}>
            <Link href={getRatesDetailPath(target)}>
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

          <Link href={getRatesDetailPath(target)}>
            <Flex sx={{ justifyContent: "center", pt: 2 }}>
              <TokenIcon
                sx={{ cursor: "pointer" }}
                token={getTargetUnderlying(target) ?? target}
                protocol={getTickerMetadata(target)?.icon}
                assetType={assetType}
              />
            </Flex>
          </Link>

          {isDeprecatedAdapter && (
            <Text
              sx={{
                mt: 2,
                textAlign: "center",
                display: "inline-block",
                color: "warning",
                fontSize: 2,
                fontWeight: 600,
              }}
            >
              Deprecated
            </Text>
          )}

          {children}
        </Flex>
      </Flex>
    </ErrorBoundary>
  );
}

export function PTCard({ pt, hideBuy, ...props }: PropsWithChildren<PTCardProps>): JSX.Element {
  const { targetName, underlyingName } = pt.series;
  const isMatured = dayjs().unix() >= pt.series.maturity.unix();

  return (
    <PositionCardLayout
      series={pt.series}
      title={`${targetName} Principal Tokens`}
      assetType="pt"
      maturity={pt.series.maturity}
      {...props}
    >
      <Grid columns={[1, 2]} sx={cardSectionStyle}>
        <CardData
          title={
            <WithTooltip
              content={`Maturity is the date (00:00 UTC) that a Principal Token matures. After this point, you'll be able to burn Principal Tokens and redeem ${targetName} from Sense.`}
            >
              Maturity
            </WithTooltip>
          }
          value={pt.series.maturity.format(MATURITY_FORMAT)}
        />
        <CardData
          title={
            <WithTooltip
              content={`Cost basis is the amount of total ${underlyingName} that was spent to acquire ${pt.balance} ${targetName} PTs.`}
            >
              Cost Basis
            </WithTooltip>
          }
          value={
            <FullValueTooltip value={pt.costBasis}>
              {pt.hasTransfers ? (
                <Obfuscate reason="We do not currently support cost basis for positions where PTs have been sourced externally or transferred out.">
                  N/A
                </Obfuscate>
              ) : (
                <span>
                  {pt.costBasis.toFormat(4)} {underlyingName}
                </span>
              )}
            </FullValueTooltip>
          }
        />
        <CardData
          title="Balance"
          value={<FullValueTooltip value={pt.balance}>{pt.balance.toFormat(6)}</FullValueTooltip>}
        />
        <CardData
          title={
            <WithTooltip content="This is the APY implied by the current market price of the Principal Token.">
              {targetName} Future Implied APY
            </WithTooltip>
          }
          value={`${isMatured ? 0 : formatExtremeNumber(pt.impliedApy)}%`}
        />
      </Grid>

      <Box sx={cardSectionStyle}>
        <HighlightData
          title={
            <WithTooltip
              content={`The instantaneous valuation of your ${targetName} PT balance. It may seem lower than usual when the series is mature but not yet settled.`}
            >
              Current Position
            </WithTooltip>
          }
          body={
            <FullValueTooltip value={pt.position}>
              <span>
                {pt.position.toFormat(4)} {underlyingName}
              </span>
            </FullValueTooltip>
          }
          info={
            !pt.hasTransfers && (
              <>
                Avg Profit:{" "}
                <Text sx={{ color: "text", pl: 1 }}>
                  <WithTooltip
                    content={`Performance of your ${targetName} PT balance since you were last flat.`}
                  >
                    {smallValueFormat(pt.avgProfit, 3)}%
                  </WithTooltip>
                </Text>
              </>
            )
          }
        />

        <HighlightData
          sx={{ mt: 4 }}
          title={
            <WithTooltip
              content={`The amount of value returned from redeeming ${targetName} PTs on or after its maturity ${pt.series.maturity.format(
                MATURITY_FORMAT
              )}.`}
            >
              Future Position
            </WithTooltip>
          }
          body={
            <FullValueTooltip value={pt.futurePosition}>
              <span>
                {pt.futurePosition.toFormat(4)} {underlyingName}
              </span>
            </FullValueTooltip>
          }
          info={
            !pt.hasTransfers && (
              <>
                Avg Profit:{" "}
                <Text sx={{ color: "text", pl: 1 }}>
                  <WithTooltip
                    side="bottom"
                    content={`The average profit from holding all your Principal Tokens until maturity. The profit is denominated in % and is in terms of the Principal Token's underyling. E.g. for cDAI Principal Tokens, the underlying is DAI.`}
                  >
                    {bigNumberKFormat(pt.avgProfit)}%
                  </WithTooltip>
                </Text>
              </>
            )
          }
        />
      </Box>

      <PTPositionAction pt={pt} hideBuy={hideBuy} sx={{ pt: 4 }} />
    </PositionCardLayout>
  );
}

export function YTCard({ yt, hideBuy, ...props }: PropsWithChildren<YTCardProps>): JSX.Element {
  const { targetName, underlyingName } = yt.series;
  const isMatured = dayjs().unix() >= yt.series.maturity.unix();

  return (
    <PositionCardLayout
      series={yt.series}
      title={`${targetName} Yield Tokens`}
      assetType="yt"
      maturity={yt.series.maturity}
      {...props}
    >
      <Grid columns={[1, 2]} sx={cardSectionStyle}>
        <CardData
          title={
            <WithTooltip content="Maturity is the date (00:00 UTC) that a Yield Token matures, after which no more potential yield will accrue to the Yield Tokens. After this point, you'll be able to Collect any remaining accrued yield.">
              Maturity
            </WithTooltip>
          }
          value={yt.series.maturity.format(MATURITY_FORMAT)}
        />
        <CardData
          title="Balance"
          value={<FullValueTooltip value={yt.balance}>{yt.balance.toFormat(4)}</FullValueTooltip>}
        />
        <CardData title={`${targetName} Current APY`} value={yt.apy ? `${yt.apy.toFixed(2)}%` : "N/A"} />
        <CardData
          title={
            <WithTooltip content="This is the APY implied by the current market price of the Principal Token.">
              {targetName} Future Implied APY
            </WithTooltip>
          }
          value={`${isMatured ? 0 : formatExtremeNumber(yt.impliedApy)}%`}
        />
        <CardData
          title={
            <WithTooltip
              content={`The amount of past yield that can be collected from your entire ${targetName} YT balance right now. In other words, it's the accrued yield since the last time you collected.`}
            >
              Accrued Past Yield
            </WithTooltip>
          }
          value={
            <FullValueTooltip value={yt.accruedYieldInUnderlying}>
              {yt.accruedYieldInUnderlying?.toFormat(3)}
            </FullValueTooltip>
          }
        />
        <CardData
          title={
            <WithTooltip
              content={`Cost basis is the amount of total ${underlyingName} that was spent to acquire ${yt.balance} ${targetName} YTs, minus any past yield collected from the position.`}
            >
              Cost Basis
            </WithTooltip>
          }
          value={
            yt.hasTransfers ? (
              <Obfuscate reason="We do not currently support cost basis for positions where YTs have been sourced externally or transferred out.">
                N/A
              </Obfuscate>
            ) : (
              <FullValueTooltip value={yt.costBasis}>
                <span>
                  {yt.costBasis.toFormat(4)} {underlyingName}
                </span>{" "}
              </FullValueTooltip>
            )
          }
        />
      </Grid>

      <Box sx={cardSectionStyle}>
        <HighlightData
          title={
            <WithTooltip content="The instantaneous valuation of your YT balance. Includes the YT price implied by Sense Space & any uncollected past yield.">
              Current Position
            </WithTooltip>
          }
          body={
            <FullValueTooltip value={yt.position}>
              <span>
                {yt.position.toFormat(4)} {underlyingName}
              </span>
            </FullValueTooltip>
          }
          info={
            !position.hasTransfers ? (
              <>
                Avg Profit:{" "}
                <Text sx={{ color: "text", pl: 1 }}>
                  <WithTooltip content="Performance of your YT balance since you were last flat. Includes all collected and uncollected past yield.">
                    {smallValueFormat(yt.avgProfit, 3)}%
                  </WithTooltip>
                </Text>
              </>
            ) : null
          }
        />

        <HighlightData
          sx={{ mt: 4 }}
          title={
            <WithTooltip
              content={
                <>
                  The amount of estimated future yield that can be collected from your entire {targetName} YT
                  balance on or after its maturity ({yt.series.maturity.format("MMM Do YYY")}), minus any past
                  yield collected from the position.
                  <br />
                  <br />
                  NOTE: This is just an estimation. We assume that the {targetName} APY is held constant at{" "}
                  {yt.apy?.toFixed(6)}% until the Yield Token’s maturity (
                  {yt.series.maturity.format(MATURITY_FORMAT)}
                  ).
                </>
              }
            >
              Future Position (Estimated)
            </WithTooltip>
          }
          body={
            <FullValueTooltip value={yt.futurePosition}>
              <span>
                {yt.futurePosition.toFormat(4)} {underlyingName}
              </span>
            </FullValueTooltip>
          }
          info={
            !yt.hasTransfers ? (
              <>
                Avg Profit:{" "}
                <Text sx={{ color: "text", pl: 1 }}>
                  <WithTooltip content="Estimated performance of your YT balance at maturity. Includes collected and uncollected past yield and estimated future yield.">
                    {smallValueFormat(yt.futureAvgProfit, 3)}%
                  </WithTooltip>
                </Text>
              </>
            ) : null
          }
        />
      </Box>

      <YTPositionAction yt={yt} hideBuy={hideBuy} sx={{ pt: 4 }} />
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
      series={position.series}
      assetType="pt"
      title={`${targetName} Space LP Shares`}
      maturity={position.series.maturity}
      {...props}
    >
      <Grid columns={[1, 2]} sx={cardSectionStyle}>
        <CardData
          title={
            <WithTooltip
              content={`Maturity is the date (00:00 UTC) that Spaces' Principal Tokens mature, after which Space LPs can exit their liquidity position with principal protection in ${underlyingName} terms.`}
            >
              Maturity
            </WithTooltip>
          }
          value={position.series.maturity.format(MATURITY_FORMAT)}
        />
        <CardData
          title={
            <WithTooltip
              content={`The APY is calculated using the weighted average of the Target APY, Principal Token implied rate, and estimated Space swap fees.`}
            >
              Pool APY
            </WithTooltip>
          }
          value={position.poolApy ? `${position.poolApy.toFormat(2)}%` : "N/A"}
        />
        <CardData
          title="Balance"
          value={<FullValueTooltip value={position.balance}>{position.balance.toFormat(4)}</FullValueTooltip>}
        />
        <CardData
          title={
            <WithTooltip content={`Your relative liquidity contribution to the ${targetName} Space Pool`}>
              Share
            </WithTooltip>
          }
          value={<FullValueTooltip value={position.share}>{position.share.toFormat(6)}%</FullValueTooltip>}
        />
        <CardData
          title={
            <WithTooltip
              content={`Cost basis is the amount of total ${underlyingName} that was spent to acquire ${position.share.toFixed(
                6
              )}% of ${targetName} Space LP liquidity shares`}
            >
              Cost Basis
            </WithTooltip>
          }
          value={
            position.hasTransfers ? (
              <Obfuscate reason="We do not currently support cost basis for positions where LP Shares have been sourced externally or transferred out.">
                N/A
              </Obfuscate>
            ) : (
              <FullValueTooltip value={position.costBasis}>
                {position.costBasis.toFormat(4)} {underlyingName}
              </FullValueTooltip>
            )
          }
        />
      </Grid>

      <Box sx={cardSectionStyle}>
        <HighlightData
          title={
            <WithTooltip
              content={`The instantaneous valuation of your ${targetName} Space LP liquidity share.`}
            >
              Current Position
            </WithTooltip>
          }
          body={
            <FullValueTooltip value={position.position}>
              {position.position.toFormat(4)} {underlyingName}
            </FullValueTooltip>
          }
          info={
            !position.hasTransfers ? (
              <>
                Avg Profit:{" "}
                <Text sx={{ color: "text", pl: 1 }}>
                  <WithTooltip
                    content={`Performance of your ${targetName} Space LP liquidity share since you were last flat.`}
                  >
                    {smallValueFormat(position.avgProfit, 3)}%
                  </WithTooltip>
                </Text>
              </>
            ) : null
          }
        />
      </Box>

      <PoolDropdown
        pool={{ ...position.series.pool, tvl: position.poolTvl }}
        series={position.series}
        sx={{ pt: 4 }}
      />
    </PositionCardLayout>
  );
}
