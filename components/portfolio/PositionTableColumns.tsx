/** @jsxImportSource theme-ui */
import Skeleton from "react-loading-skeleton";
import Link from "next/link";
import { Text, Flex, ThemeUIStyleObject, Link as ThemeUILink } from "theme-ui";

import WithTooltip from "@/components/WithTooltip";
import Tooltip from "@/components/Tooltip";
import TokenIcon from "@/components/TokenIcon";
import {
  YTPositionAction,
  HighlightData,
  PTPositionAction,
  FullValueTooltip,
  PoolDropdown,
  RLVDropdown,
  RLVMaturityInfo,
} from "@/components/portfolio/Shared";
import {
  smallValueFormat,
  getTickerMetadata,
  getTargetUnderlying,
  bigNumberKFormat,
  formatExtremeNumber,
  createCalendarLink,
  sortMaturity,
  formatTargetSymbol,
  getSeriesId,
} from "@/lib/utils";
import { dayjs } from "@/lib/dayjs";
import { getRatesDetailPath } from "@/lib/router";
import { DEPRECATED_ADAPTERS, DEPRECATED_SERIES, MATURITY_FORMAT } from "@/lib/constants";
import { Kind, Position, YT } from "@/types/models";
import Obfuscate from "@/components/Obfuscate";
import Icon from "@/components/Icon";
import { TokenList } from "@/components/TokenList";
import { ApyBreakdown } from "@/components/ApyBreakdown";
import { ReactNode } from "react";

const cellText: ThemeUIStyleObject = {
  fontSize: 1,
  fontWeight: "bold",
  lineHeight: 1.2,
  whiteSpace: "nowrap",
};

export const nameColumn = {
  Header: "Name",
  Cell: ({ row }) => {
    const series = row.original.series;
    const kind = row.original.kind;
    const isDeprecatedAdapter = DEPRECATED_ADAPTERS.includes(series.adapter.toLowerCase());
    const isDeprecatedSeries = DEPRECATED_SERIES.includes(getSeriesId(series));
    const isDeprecated = isDeprecatedAdapter || isDeprecatedSeries;

    const meta = getTickerMetadata(series.targetName);
    return (
      <Link href={getRatesDetailPath(series.targetName)}>
        <div>
          <Flex sx={{ display: "flex", alignItems: "center", cursor: "pointer" }}>
            <TokenIcon
              token={getTargetUnderlying(series.targetName) || series.underlyingName}
              protocol={meta?.icon}
              bgIcons={
                !["lpshare", "rlv"].includes(kind)
                  ? meta && meta.bgIcons
                    ? [...meta.bgIcons, kind]
                    : [kind]
                  : meta?.bgIcons
              }
              bottomIcon={meta?.bottomIcon}
              scale={2.8}
            />
            <Text sx={{ fontSize: 2, ml: 2, fontWeight: "bold" }}>
              {formatTargetSymbol(series.targetName)}
            </Text>
            {kind === "rlv" && (
              <Tooltip flex content="Rolling Liquidity Vault (RLV)" side="top" sx={{ px: 3, py: 2 }}>
                <Icon data-testid="rlv-icon" name="rlv" size="2.8rem" sx={{ ml: 2, color: "text" }} />
              </Tooltip>
            )}
          </Flex>
          {isDeprecated && (
            <Text
              sx={{
                display: "inline-block",
                color: "warning",
                fontSize: 0,
                fontWeight: 600,
              }}
            >
              Deprecated
            </Text>
          )}
        </div>
      </Link>
    );
  },
};

interface MaturityProps {
  kind: Kind | "series";
  targetName: string;
  maturity: dayjs.Dayjs;
}

interface CalendarLinkProps extends MaturityProps {
  disabled?: boolean;
}

function CalendarLink({ kind, targetName, maturity, disabled }: CalendarLinkProps) {
  return (
    <Tooltip side="top" content="Add to calendar" hidden={disabled}>
      <ThemeUILink
        href={disabled ? undefined : createCalendarLink(kind, targetName, maturity)}
        target="_blank"
        rel="noreferrer"
        hidden={disabled}
        sx={{
          "&[hidden]": {
            visibility: "hidden",
          },
          "&:hover:not([hidden])": {
            opacity: 1,
          },
          variant: "links.nostyle",
          color: "primary",
          display: "inline-block",
          opacity: 0,
          transition: "opacity 0.2s ease-in-out",
        }}
      >
        <Icon name="googleCalendar" sx={{ ml: 2 }} />
      </ThemeUILink>
    </Tooltip>
  );
}

function MaturityInfo({ maturity }) {
  const isMatured = maturity.isBefore(dayjs());

  return (
    <div>
      <Text sx={{ color: isMatured ? "success" : "primary", display: "block" }}>
        {isMatured ? "Matured" : maturity.fromNow()}
      </Text>
    </div>
  );
}

export function MaturityCell({
  maturity,
  kind,
  targetName,
  info,
}: MaturityProps & { info?: ReactNode }): JSX.Element {
  const isMatured = maturity.isBefore(dayjs());

  return (
    <HighlightData
      sx={{ "&:hover a": { opacity: 1 } }}
      body={
        <Flex sx={{ alignItems: "center", fontSize: 1, maxHeight: "1.2em" }}>
          <Text sx={cellText}>{maturity.format(MATURITY_FORMAT)}</Text>
          <CalendarLink kind={kind} targetName={targetName} maturity={maturity} disabled={isMatured} />
        </Flex>
      }
      info={info ?? <MaturityInfo maturity={maturity} />}
    />
  );
}

export const ptColumns = [
  {
    Header: () => (
      <WithTooltip
        side="top"
        content="Maturity is the date (00:00 UTC) that the Principal Token matures. After this point, you'll be able to burn Principal Tokens and redeem the target from Sense."
      >
        Maturity
      </WithTooltip>
    ),
    accessor: "series.maturity",
    sortType: sortMaturity,
    Cell: ({ value, row, info }) => (
      <MaturityCell
        maturity={value}
        targetName={row.original.series.targetName}
        kind={row.original.kind}
        info={info}
      />
    ),
  },
  {
    Header: () => (
      <WithTooltip
        side="top"
        content={`Cost basis is the amount of total underlying that was spent to acquire Principal Tokens.`}
      >
        Cost Basis
      </WithTooltip>
    ),
    accessor: "costBasis",
    Cell: ({ value, row }) => {
      const cell = (
        <FullValueTooltip value={value}>
          <Text sx={cellText}>{`${value.toFormat(4)} ${row.original.series.underlyingName}`}</Text>
        </FullValueTooltip>
      );
      return row.original.hasTransfers ? (
        <Obfuscate>N/A {row.original.series.underlyingName}</Obfuscate>
      ) : (
        cell
      );
    },
  },
  {
    Header: () => (
      <WithTooltip
        side="top"
        content="This is the APY implied by the current market price of the Principal Token."
      >
        Market APY
      </WithTooltip>
    ),
    accessor: "impliedApy",
    Cell: ({ value, row }) => (
      <Text sx={cellText}>
        {dayjs().unix() >= row.original.series.maturity.unix() ? 0 : formatExtremeNumber(value)}%
      </Text>
    ),
  },
  {
    Header: "Balance",
    accessor: "balance",
    Cell: ({ value }) => (
      <FullValueTooltip value={value}>
        <Text sx={cellText}>{value.toFormat(4)}</Text>
      </FullValueTooltip>
    ),
  },
  {
    Header: () => (
      <WithTooltip
        side="top"
        content={`The instantaneous valuation of your Principal Token balance. It may seem lower than usual when the series is mature but not yet settled.`}
      >
        Current Position
      </WithTooltip>
    ),
    accessor: "position",
    Cell: ({ value, row }) => (
      <HighlightData
        body={
          <FullValueTooltip value={value}>
            <span>
              {value.toFormat(4)} {row.original.series.underlyingName}
            </span>
          </FullValueTooltip>
        }
        info={
          <div>
            {row.original.underlyingPriceUSD && (
              <Text
                sx={{
                  display: "inline-block",
                  mt: -1,
                  mb: 1,
                  color: "neutral",
                  fontSize: 1,
                }}
              >
                ${bigNumberKFormat(value.times(row.original.underlyingPriceUSD))} USD
              </Text>
            )}
            {!row.original.hasTransfers ? (
              <Flex sx={{ alignItems: "center" }}>
                Avg PnL:{" "}
                <Text sx={{ color: "text", pl: 1 }}>
                  <WithTooltip
                    side="bottom"
                    content={`Performance of your Principal Tokens since you were last flat.`}
                  >
                    {smallValueFormat(row.original.avgProfit, 3)}%
                  </WithTooltip>
                </Text>
              </Flex>
            ) : null}
          </div>
        }
      />
    ),
  },
  {
    Header: () => (
      <WithTooltip
        side="top"
        content={`The amount of value returned from redeeming Principal Tokens on or after its maturity.`}
      >
        Future Position
      </WithTooltip>
    ),
    accessor: "futurePosition",
    Cell: ({ value, row }) => (
      <HighlightData
        body={
          dayjs().isBefore(row.original.series.maturity) ? (
            <FullValueTooltip value={value}>
              <span>
                {value.toFormat(4)} {row.original.series.underlyingName}
              </span>
            </FullValueTooltip>
          ) : (
            <WithTooltip
              side="bottom"
              content="This position has matured and will grow at the rate of the Target Current APY."
            >
              <span data-testid="pt-future-position-cell">N/A</span>
            </WithTooltip>
          )
        }
        info={
          !row.original.hasTransfers &&
          dayjs().isBefore(row.original.series.maturity) && (
            <>
              Avg Profit:{" "}
              <Text sx={{ color: "text", pl: 1 }}>
                <WithTooltip
                  side="bottom"
                  content={`The average profit from holding all your Principal Tokens until maturity. The profit is denominated in % and is in terms of the Principal Token's underyling. E.g. for cDAI Principal Tokens, the underlying is DAI.`}
                >
                  {bigNumberKFormat(row.original.avgProfit)}%
                </WithTooltip>
              </Text>
            </>
          )
        }
      />
    ),
  },
];

export const ytColumns = [
  {
    Header: () => (
      <WithTooltip
        side="top"
        content="Maturity is the date (00:00 UTC) that the Yield Token matures, after which no more potential yield will accrue to the Yield Tokens. After this point, you'll be able to Collect any remaining accrued yield."
      >
        Maturity
      </WithTooltip>
    ),
    accessor: "series.maturity",
    sortType: sortMaturity,
    Cell: ({ value, row, info }) => (
      <MaturityCell
        maturity={value}
        targetName={row.original.series.targetName}
        kind={row.original.kind}
        info={info}
      />
    ),
  },
  {
    Header: () => (
      <WithTooltip
        side="top"
        content={`Cost basis is the amount of total underlying that was spent to acquire Yield Tokens, minus any past yield collected from the position.`}
      >
        Cost Basis
      </WithTooltip>
    ),
    accessor: "costBasis",
    Cell: ({ value, row }) => {
      const cell = (
        <FullValueTooltip value={value}>
          <Text sx={cellText}>{`${value.toFormat(4)} ${row.original.series.underlyingName}`}</Text>
        </FullValueTooltip>
      );
      return row.original.hasTransfers ? (
        <Obfuscate>N/A {row.original.series.underlyingName}</Obfuscate>
      ) : (
        cell
      );
    },
  },
  {
    Header: "Balance",
    accessor: "balance",
    Cell: ({ value }) => (
      <FullValueTooltip value={value}>
        <Text sx={cellText}>{value.toFormat(4)}</Text>
      </FullValueTooltip>
    ),
  },
  {
    Header: () => (
      <WithTooltip
        side="top"
        content="Current APY of the YT’s yield-bearing asset. Includes the reward APY from token incentives, which is sourced from the DeFiLlama API (24 hr)."
      >
        Target APY
      </WithTooltip>
    ),
    accessor: "apy",
    Cell: ({ value, row: { original } }) => {
      const hasRewards = original.rewardTokens?.length > 0;
      const onlyMorphoRewards =
        original.rewardTokens?.length === 1 && original.rewardTokens[0].symbol === "MORPHO";

      return (
        <div>
          {hasRewards && original.apyDetails ? (
            <ApyBreakdown apyDetails={original.apyDetails} rewardTokens={original.rewardTokens} />
          ) : onlyMorphoRewards ? (
            <WithTooltip
              side="top"
              content="We cannot know the APY of MORPHO until the current epoch finishes. To see potential rewards, please check the annualized projected MORPHO rewards you could get under the 'FUTURE POSITION' column."
            >
              <Text sx={cellText}>{value ? value.toFixed(2) : "--- "}%</Text>
            </WithTooltip>
          ) : (
            <Text sx={cellText}>{value ? value.toFixed(2) : "--- "}%</Text>
          )}
          {hasRewards && (
            <Flex sx={{ height: 3 }}>
              + <TokenList tokens={original.rewardTokens} scale={1.6} sx={{ pl: 1, pt: 1 }} />
            </Flex>
          )}
        </div>
      );
    },
  },
  {
    Header: () => (
      <WithTooltip
        side="top"
        content="This is the APY implied by the current market price of the Principal Token."
      >
        Market APY
      </WithTooltip>
    ),
    accessor: "impliedApy",
    Cell: ({ value, row }) => (
      <Text sx={cellText}>
        {dayjs().unix() >= row.original.series.maturity.unix() ? 0 : formatExtremeNumber(value)}%
      </Text>
    ),
  },
  {
    Header: () => (
      <WithTooltip
        side="top"
        content="The amount of past yield & token incentives that can be collected from your entire YT balance right now."
      >
        Accrued Past Yield
      </WithTooltip>
    ),
    accessor: "accruedYieldInUnderlying",
    Cell: ({ value, row: { original } }) => {
      const hasRewards = original.rewardTokens?.length > 0;
      const underlying = original.series.underlyingName;

      return (
        <Flex sx={{ flexDirection: "column" }}>
          <Flex sx={{ alignItems: "center" }}>
            <TokenIcon
              token={getTargetUnderlying(underlying) || underlying}
              protocol={getTickerMetadata(underlying)?.icon}
              scale={1.4}
              sx={{ mr: 1 }}
            />
            <FullValueTooltip value={value}>
              <Text sx={cellText}>{`${value.toFormat(3)} ${original.series.underlyingName}`}</Text>
            </FullValueTooltip>
          </Flex>
          {hasRewards &&
            original.rewardTokens.map((token) => (
              <>
                <Flex sx={{ alignItems: "center" }}>
                  <TokenIcon
                    token={getTargetUnderlying(token.symbol) || token.symbol}
                    protocol={getTickerMetadata(token.symbol)?.icon}
                    scale={1.4}
                    sx={{ mr: 1 }}
                  />
                  <FullValueTooltip value={token.accrued}>
                    <Text sx={cellText}>{`${token.accrued.toFormat(3)} ${token.symbol}`}</Text>
                  </FullValueTooltip>
                </Flex>
              </>
            ))}
        </Flex>
      );
    },
  },
  {
    Header: () => (
      <WithTooltip
        side="top"
        content="The instantaneous valuation of your YT Balance. Includes the YT price, implied by Sense Space & any uncollected past yield."
      >
        Current Position
      </WithTooltip>
    ),
    accessor: "position",
    Cell: ({ value: position, row }) => {
      const ytPosition: YT = row.original;

      return position ? (
        <HighlightData
          body={
            ytPosition.underlyingPriceUSD ? (
              <Text sx={cellText}>
                <WithTooltip
                  content={
                    <Text sx={cellText}>
                      ${bigNumberKFormat(position.times(ytPosition.underlyingPriceUSD))} USD
                    </Text>
                  }
                  sx={{ p: 2 }}
                >
                  <FullValueTooltip value={position}>
                    {position.toFormat(4)} {ytPosition.series.underlyingName}
                  </FullValueTooltip>
                </WithTooltip>
              </Text>
            ) : (
              <FullValueTooltip value={position}>
                <span>
                  {position.toFormat(4)} {ytPosition.series.underlyingName}
                </span>
              </FullValueTooltip>
            )
          }
          info={
            <div>
              {!ytPosition.hasTransfers ? (
                <Flex sx={{ alignItems: "center" }}>
                  Avg PnL:{" "}
                  <Text sx={{ color: "text", pl: 1 }}>
                    <WithTooltip
                      side="bottom"
                      content={`Performance of your YT balance in ${ytPosition.series.underlyingName} since you were last flat. Includes all collected and uncollected past yield and token rewards. Token data sourced from the DeFI Llama API (24 hr).`}
                    >
                      {ytPosition.avgProfit.isFinite() ? smallValueFormat(ytPosition.avgProfit, 3) : "--- "}%
                    </WithTooltip>
                  </Text>
                </Flex>
              ) : null}
            </div>
          }
        />
      ) : (
        <Skeleton />
      );
    },
  },
  {
    Header: () => (
      <WithTooltip
        content={
          <>
            The amount of estimated future yield that can be collected from your entire Yield Token balance on
            or after its maturity, minus any past yield collected from the position.
            <br />
            <br />
            NOTE: This is just an estimation.
          </>
        }
      >
        Future Position (Estimated)
      </WithTooltip>
    ),
    accessor: "futurePosition",
    Cell: ({ value: futurePosition, row }) => {
      const ytPosition: YT = row.original;

      if (!futurePosition)
        return (
          <Flex sx={{ justifyItems: "center", alignItems: "center", fontWeight: "bold" }}>
            <WithTooltip side="bottom" content="We were unable to source APY data for this token.">
              N/A
            </WithTooltip>
          </Flex>
        );
      return (
        <HighlightData
          body={
            dayjs().isBefore(ytPosition.series.maturity) ? (
              ytPosition.underlyingPriceUSD ? (
                <Text sx={cellText}>
                  <WithTooltip
                    content={
                      <Text sx={cellText}>
                        ${bigNumberKFormat(futurePosition.times(ytPosition.underlyingPriceUSD))} USD
                      </Text>
                    }
                    sx={{ p: 2 }}
                  >
                    <FullValueTooltip value={futurePosition}>
                      {futurePosition.toFormat(4)} {ytPosition.series.underlyingName}
                    </FullValueTooltip>
                  </WithTooltip>
                </Text>
              ) : (
                <FullValueTooltip value={futurePosition}>
                  <span>
                    {futurePosition.toFormat(4)} {ytPosition.series.underlyingName}
                  </span>
                </FullValueTooltip>
              )
            ) : (
              <WithTooltip
                side="bottom"
                content="This position has matured, so it doesn't accrue future value."
              >
                N/A
              </WithTooltip>
            )
          }
          info={
            dayjs().isBefore(ytPosition.series.maturity) && (
              <div>
                {!ytPosition.hasTransfers && ytPosition.futureAvgProfit ? (
                  <Flex sx={{ alignItems: "center" }}>
                    Avg PnL:{" "}
                    <Text sx={{ color: "text", pl: 1 }}>
                      <WithTooltip
                        side="bottom"
                        content={`Estimated performance of your YT balance in ${ytPosition.series.underlyingName} at maturity. Includes all collected and uncollected past yield and token rewards, as well as future yield, assuming constant yield, emissions, and price of token reward(s). Token data sourced from the DeFI Llama API (24 hr).`}
                      >
                        {ytPosition.futureAvgProfit.isFinite()
                          ? smallValueFormat(ytPosition.futureAvgProfit, 3)
                          : "--- "}
                        %
                      </WithTooltip>
                    </Text>
                  </Flex>
                ) : null}
                {ytPosition.projectedRewards?.map((reward) => (
                  <Flex key={reward.token} sx={{ pt: 1, alignItems: "center" }}>
                    <Tooltip
                      side="bottom"
                      content={`The annualized projected ${reward.symbol} rewards for this position.`}
                      sx={{ p: "0.6rem" }}
                    >
                      <TokenIcon token={reward.symbol} scale={1.2} sx={{ mr: 1 }} />
                    </Tooltip>
                    <FullValueTooltip value={reward.amount}>
                      {reward.amount.toFormat(3)} {reward.symbol}
                    </FullValueTooltip>
                  </Flex>
                ))}
              </div>
            )
          }
        />
      );
    },
  },
];

function RLVMaturityCell({ value: maturity, row }) {
  const pool = row.original;

  const phaseEndDate = pool.rlv?.isOnCooldown
    ? pool.rlv.lastSettle?.add(pool.rlv.cooldown)
    : pool.series.maturity;

  return (
    <MaturityCell
      kind="rlv"
      maturity={maturity}
      targetName={row}
      info={<RLVMaturityInfo isCooldown={pool.rlv.isOnCooldown} phaseEndDate={phaseEndDate} />}
    />
  );
}

export const lpShareColumns = [
  {
    Header: () => (
      <WithTooltip
        side="top"
        content="Maturity is the date (00:00 UTC) that Spaces' Principal Tokens mature, after which Space LPs can exit their liquidity position with principal protection in underlying terms."
      >
        Maturity
      </WithTooltip>
    ),
    accessor: "series.maturity",
    sortType: sortMaturity,
    Cell: (props) =>
      props.row.original.rlv ? (
        <RLVMaturityCell {...props} />
      ) : (
        <MaturityCell
          {...props}
          maturity={props.value}
          targetName={props.row.original.series.targetName}
          kind={props.row.original.kind}
        />
      ),
  },
  {
    Header: () => (
      <WithTooltip
        sx={{ maxWidth: "40rem" }}
        content={
          <>
            For <b>Space Pools</b>, the APY is the weighted average of the Target APY, PT fixed rate, and
            estimated swap fees.
            <br />
            For <b>RLVs</b>, the APY = Space Pool APY + yield from YTs, held in the RLV. For RLVs that are in
            the cooldown phase, this field will be empty, since there is no actively managed pool.
          </>
        }
      >
        APY
      </WithTooltip>
    ),
    accessor: "poolApy",
    Cell: ({ value: poolApy, row }) => {
      const pool = row.original;

      return pool.rlv?.isOnCooldown || poolApy === null ? (
        <>N/A</>
      ) : (
        <FullValueTooltip value={poolApy}>
          <Text sx={cellText}>{poolApy.toFormat(2)}%</Text>
        </FullValueTooltip>
      );
    },
  },
  {
    Header: "Balance",
    accessor: "balance",
    Cell: ({ value }) => (
      <FullValueTooltip value={value}>
        <Text sx={cellText}>{value.toFormat(4)}</Text>
      </FullValueTooltip>
    ),
  },
  {
    Header: () => (
      <WithTooltip side="top" content={`Your relative liquidity contribution to the Space Pool.`}>
        Share
      </WithTooltip>
    ),
    accessor: "share",
    Cell: ({ value }) => (
      <FullValueTooltip value={value}>
        <Text sx={cellText}>{`${value.toFormat(6)}%`}</Text>
      </FullValueTooltip>
    ),
  },
  {
    Header: () => (
      <WithTooltip
        side="top"
        content={`Cost basis is the amount of total underlying that was spent to acquire LP shares.`}
      >
        Cost Basis
      </WithTooltip>
    ),
    accessor: "costBasis",
    Cell: ({ value, row }) => {
      const cell = (
        <FullValueTooltip value={value}>
          <Text sx={cellText}>{`${value.toFormat(3)} ${row.original.series.underlyingName}`}</Text>
        </FullValueTooltip>
      );
      return row.original.hasTransfers ? (
        <Obfuscate>N/A {row.original.series.underlyingName}</Obfuscate>
      ) : (
        cell
      );
    },
  },
  {
    Header: () => (
      <WithTooltip side="top" content={`The instantaneous valuation of your Space LP liquidity share.`}>
        Current Position
      </WithTooltip>
    ),
    accessor: "position",
    Cell: ({ value, row }) => {
      const cell = (
        <HighlightData
          body={
            <FullValueTooltip value={value}>
              <span>
                {value.toFormat(4)} {row.original.series.underlyingName}
              </span>
            </FullValueTooltip>
          }
          info={
            <div>
              {row.original.underlyingPriceUSD && (
                <Text
                  sx={{
                    display: "inline-block",
                    mt: -1,
                    mb: 1,
                    color: "neutral",
                    fontSize: 1,
                  }}
                >
                  ${bigNumberKFormat(value.times(row.original.underlyingPriceUSD))} USD
                </Text>
              )}
              {!row.original.hasTransfers ? (
                <Flex sx={{ alignItems: "center" }}>
                  Avg PnL:{" "}
                  <Text sx={{ color: "text", pl: 1 }}>
                    <WithTooltip
                      content={`Performance of your ${row.original.series.targetName} Space LP liquidity share since you were last flat.`}
                    >
                      {smallValueFormat(row.original.avgProfit, 3)}% in {row.original.series.underlyingName}{" "}
                      terms
                    </WithTooltip>
                  </Text>
                </Flex>
              ) : null}
            </div>
          }
        />
      );

      return row.original.invalidScale ? (
        <Obfuscate reason={"We couldn't fetch a scale value for this position."}>
          N/A {row.original.series.underlyingName}
        </Obfuscate>
      ) : (
        cell
      );
    },
  },
];

function getActionElement(position: Position): JSX.Element {
  switch (position.kind) {
    case "yt":
      return <YTPositionAction yt={position} />;
    case "pt":
      return <PTPositionAction pt={position} />;
    case "lpshare":
      return (
        <PoolDropdown pool={{ ...position.series.pool, tvl: position.poolTvl }} series={position.series} />
      );
    case "rlv":
      return (
        <RLVDropdown
          pool={{ ...position.series.pool, rlv: position.rlv, tvl: position.poolTvl }}
          series={position.series}
        />
      );
  }
}

export const actionColumn = {
  Header: "Actions",
  id: "actions",
  Cell: ({ row }) => getActionElement(row.original),
};
