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
  AutoRollerDropdown,
  AutoRollerMaturityInfo,
} from "@/components/portfolio/Shared";
import {
  smallValueFormat,
  getTickerMetadata,
  getTargetUnderlying,
  bigNumberKFormat,
  formatExtremeNumber,
  createCalendarLink,
  sortMaturity,
} from "@/lib/utils";
import { dayjs } from "@/lib/dayjs";
import { getRatesDetailPath } from "@/lib/router";
import { DEPRECATED_ADAPTERS, MATURITY_FORMAT } from "@/lib/constants";
import { Position } from "@/types/models";
import Obfuscate from "@/components/Obfuscate";
import Icon from "@/components/Icon";
import { isOnCooldown } from "@/lib/api/chain";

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
    return (
      <Link href={getRatesDetailPath(series.targetName)}>
        <div>
          <Flex sx={{ display: "flex", alignItems: "center", cursor: "pointer" }}>
            <TokenIcon
              token={getTargetUnderlying(series.targetName) || series.underlyingName}
              protocol={getTickerMetadata(series.targetName)?.icon}
              assetType={kind !== "lpshare" ? kind : undefined}
              scale={2.8}
            />
            <Text sx={{ fontSize: 2, ml: 2, fontWeight: "bold" }}>{series.targetName}</Text>
            {kind === "autoroller" && (
              <Tooltip flex content="Rolling Liquidity Vault (RLV)" side="top" sx={{ px: 3, py: 2 }}>
                <Icon
                  data-testid="auto-roller-icon"
                  name="auto-roller"
                  size="2.8rem"
                  sx={{ ml: 2, color: "text" }}
                />
              </Tooltip>
            )}
          </Flex>
          {isDeprecatedAdapter && (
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

function CalendarLink({ row }) {
  return (
    <Tooltip side="top" content="Add to calendar">
      <ThemeUILink
        href={createCalendarLink(row.original)}
        target="_blank"
        rel="noreferrer"
        sx={{
          variant: "links.nostyle",
          color: "primary",
          display: "inline-block",
          visibility: "hidden",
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

function MaturityCell({ value: maturity, row, info }): JSX.Element {
  const isMatured = maturity.isBefore(dayjs());

  return (
    <HighlightData
      sx={{
        "&:hover a": { visibility: "visible", opacity: 1 },
      }}
      body={
        <Flex sx={{ alignItems: "center" }}>
          <Text sx={cellText}>{maturity.format(MATURITY_FORMAT)}</Text>
          {!isMatured && <CalendarLink row={row} />}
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
    Cell: MaturityCell,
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
        <Obfuscate reason="We do not currently support cost basis for positions where PTs have been sourced externally or transferred out.">
          N/A {row.original.series.underlyingName}
        </Obfuscate>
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
        Future Implied APY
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
                Avg Profit:{" "}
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
    Cell: MaturityCell,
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
        <Obfuscate reason="We do not currently support cost basis for positions where YTs have been sourced externally or transferred out.">
          N/A {row.original.series.underlyingName}
        </Obfuscate>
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
        content="Current APY of the underlying yield-bearing asset. For example, the yield-bearing asset in cUSDC Yield Tokens is cUSDC."
      >
        Target Current APY
      </WithTooltip>
    ),
    accessor: "apy",
    Cell: ({ value }) => <Text sx={cellText}>{value ? value.toFixed(2) : "---"}%</Text>,
  },
  {
    Header: () => (
      <WithTooltip
        side="top"
        content="This is the APY implied by the current market price of the Principal Token."
      >
        Future Implied APY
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
        content={`The amount of past yield that can be collected from your entire Yield Token balance right now. In other words, it's the accrued yield since the last time you collected.`}
      >
        Accrued Past Yield
      </WithTooltip>
    ),
    accessor: "accruedYieldInUnderlying",
    Cell: ({ value }) => (
      <FullValueTooltip value={value}>
        <Text sx={cellText}>{value ? value.toFormat(3) : "N/A"}</Text>
      </FullValueTooltip>
    ),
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
    Cell: ({ value, row }) =>
      value ? (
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
                  Avg Profit:{" "}
                  <Text sx={{ color: "text", pl: 1 }}>
                    <WithTooltip
                      side="bottom"
                      content="Performance of your YT balance since you were last flat. Includes all collected and uncollected past yield."
                    >
                      {smallValueFormat(row.original.avgProfit, 3)}%
                    </WithTooltip>
                  </Text>
                </Flex>
              ) : null}
            </div>
          }
        />
      ) : (
        <Skeleton />
      ),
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
    Cell: ({ value, row }) => (
      <HighlightData
        body={
          dayjs().isBefore(row.original.series.maturity) ? (
            <FullValueTooltip value={value}>
              <Text sx={cellText}>{`${value.toFormat(4)} ${row.original.series.underlyingName}`}</Text>
            </FullValueTooltip>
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
          dayjs().isBefore(row.original.series.maturity) && (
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
              {!row.original.hasTransfers && row.original.futureAvgProfit ? (
                <Flex sx={{ alignItems: "center" }}>
                  Avg Profit:{" "}
                  <Text sx={{ color: "text", pl: 1 }}>
                    <WithTooltip
                      side="bottom"
                      content={`Estimated performance of your YT balance at maturity. Includes collected and uncollected past yield and estimated future yield.`}
                    >
                      {smallValueFormat(row.original.futureAvgProfit, 3)}%
                    </WithTooltip>
                  </Text>
                </Flex>
              ) : null}
            </div>
          )
        }
      />
    ),
  },
];

function AutoRollerMaturityCell({ value: maturity, row }) {
  const pool = row.original;

  const isCooldown = isOnCooldown(pool.series);
  const phaseEndDate = isCooldown
    ? pool.autoRoller.lastSettle.add(pool.autoRoller.cooldown)
    : pool.series.maturity;

  return (
    <MaturityCell
      value={maturity}
      row={row}
      info={<AutoRollerMaturityInfo isCooldown={isCooldown} phaseEndDate={phaseEndDate} />}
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
      props.row.original.autoRoller ? <AutoRollerMaturityCell {...props} /> : <MaturityCell {...props} />,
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
      const isCooldown = isOnCooldown(pool.series);

      return isCooldown || poolApy === null ? (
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
        <Obfuscate reason="We do not currently support cost basis for positions where LP Shares have been sourced externally or transferred out.">
          N/A {row.original.series.underlyingName}
        </Obfuscate>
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
                Avg Profit:{" "}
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
    ),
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
    case "autoroller":
      return (
        <AutoRollerDropdown
          pool={{ ...position.series.pool, autoRoller: position.autoRoller, tvl: position.poolTvl }}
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
