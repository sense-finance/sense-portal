/** @jsxImportSource theme-ui */
import { Fragment, useMemo } from "react";
import Skeleton from "react-loading-skeleton";
import Link from "next/link";
import { useTable, useSortBy } from "react-table";
import { Box, Spinner, Text, Flex, ThemeUIStyleObject, Link as ThemeUILink } from "theme-ui";

import WithTooltip from "@/components/WithTooltip";
import TokenIcon from "@/components/TokenIcon";
import Icon from "@/components/Icon";
import { Kind, Position, SeriesInitialized } from "@/types/models";
import {
  YTPositionAction,
  HighlightData,
  PTPositionAction,
  LPPositionAction,
  FullValueTooltip,
} from "@/components/portfolio/Shared";
import {
  smallValueFormat,
  getTickerMetadata,
  getTargetUnderlying,
  bigNumberKFormat,
  formatExtremeNumber,
} from "@/lib/utils";
import { getNetwork } from "@/lib/network";
import { dayjs } from "@/lib/dayjs";
import Button from "@/components/Button";
import { getRatesDetailPath } from "@/lib/router";
import { DEPRECATED_ADAPTERS } from "@/lib/constants";
import Obfuscate from "@/components/Obfuscate";

interface EmptyCopy {
  title: string;
  body: string;
  buttons: { text: string; href: string }[];
}

function getEmptyCopy(kind: Kind): EmptyCopy {
  switch (kind) {
    case "pt":
      return {
        title: "You don't have any Principal Tokens",
        body: "Principal Tokens represent the principal portion of a yield-bearing asset and are purchased to lend at a fixed APY or go short the future APY.",
        buttons: [
          {
            text: "Earn a fixed APY",
            href: `/${getNetwork()}/rates?sense=true`,
          },
          {
            text: "Short the future APY",
            href: `/${getNetwork()}/rates?sense=true`,
          },
        ],
      };
    case "yt":
      return {
        title: "You don't have any Yield Tokens",
        body: "Yield Tokens represent the yield portion of a yield-bearing asset and are purchased to long the future APY.",
        buttons: [
          {
            text: "Long the future APY",
            href: `/${getNetwork()}/rates?sense=true`,
          },
        ],
      };
    case "lpshare":
      return {
        title: "You don't have any Space LP Shares",
        body: "Space LP shares represent a share of a Space AMM pool where Principal Tokens and Yield Tokens of a particular series trade. Space LPs are principally protected and earn a variable yield.",
        buttons: [
          {
            text: "Add liquidity to a Space Pool",
            href: `/${getNetwork()}/pool`,
          },
        ],
      };
  }
}

function sortMaturity(rowA: any, rowB: any, columnId: string | number) {
  return rowA.values[columnId].unix() - rowB.values[columnId].unix();
}

const cellText: ThemeUIStyleObject = {
  fontSize: 1,
  fontWeight: "bold",
  lineHeight: 1.2,
  whiteSpace: "nowrap",
};

const nameColumn = {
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

function createCalendarLink(series: SeriesInitialized) {
  const title = `Maturity of your ${series.targetName} position`.replace(" ", "+");
  const startDate = series.maturity.utc().format("YYYYMMDDTHHmmSSZ");
  const endDate = series.maturity.utc().add(1, "hour").format("YYYYMMDDTHHmmSSZ");
  return `https://www.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${startDate}/${endDate}`;
}

const maturityColumn = (description: string) => ({
  Header: () => (
    <WithTooltip side="top" content={description}>
      Maturity
    </WithTooltip>
  ),
  accessor: "series.maturity",
  Cell: ({ value, row }) => {
    const isMatured = dayjs().unix() >= value?.unix();

    return (
      <HighlightData
        body={<Text sx={cellText}>{value.format("MMM Do, YYYY")}</Text>}
        info={
          <div>
            <Text sx={{ color: isMatured ? "success" : "primary", display: "block" }}>
              {isMatured ? "Matured" : value.fromNow()}
            </Text>
            {!isMatured && (
              <ThemeUILink
                href={createCalendarLink(row.original.series)}
                target="_blank"
                rel="noreferrer"
                sx={{
                  variant: "links.nostyle",
                  color: "primary",
                  display: "inline-block",
                  "&:hover": {
                    color: "mutedPrimary",
                  },
                }}
              >
                <Flex
                  sx={{ alignItems: "center", pt: 2, color: "primary", "&:hover": { cursor: "pointer" } }}
                >
                  <Icon name="plus" />
                  <Text sx={{ ml: 1, color: "inherit" }}>Add to calendar</Text>
                </Flex>
              </ThemeUILink>
            )}
          </div>
        }
      />
    );
  },
  sortType: sortMaturity,
});

const ptColumns = [
  maturityColumn(
    "Maturity is the date (00:00 UTC) that the Principal Token matures. After this point, you'll be able to burn Principal Tokens and redeem the target from Sense."
  ),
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
            {row.original.profitAndLoss && !row.original.hasTransfers ? (
              <Flex sx={{ alignItems: "center" }}>
                Profit / Loss:{" "}
                <Text sx={{ color: "text", pl: 1 }}>
                  <WithTooltip
                    side="bottom"
                    content={`Performance of your Principal Tokens since you were last flat.`}
                  >
                    {smallValueFormat(row.original.profitAndLoss, 3)}%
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
          <FullValueTooltip value={value}>
            <span>
              {value.toFormat(4)} {row.original.series.underlyingName}
            </span>
          </FullValueTooltip>
        }
        info={
          !row.original.hasTransfers && (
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

const ytColumns = [
  maturityColumn(
    "Maturity is the date (00:00 UTC) that the Yield Token matures, after which no more potential yield will accrue to the Yield Tokens. After this point, you'll be able to Collect any remaining accrued yield."
  ),
  // {
  //   Header: () => (
  //     <WithTooltip
  //       side="top"
  //       content={`Cost basis is the amount of total underlying that was spent to acquire Yield Tokens, minus any past yield collected from the position.`}
  //     >
  //       Cost Basis
  //     </WithTooltip>
  //   ),
  //   accessor: "costBasis",
  //   Cell: ({ value, row }) => (
  //     <FullValueTooltip value={value}>
  //       <Text sx={cellText}>
  //         {value.toFormat(4)} {row.original.series.underlyingName}
  //       </Text>
  //     </FullValueTooltip>
  //   ),
  // },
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
    Cell: ({ value }) => <Text sx={cellText}>{value.toFixed(2)}%</Text>,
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
    accessor: "accruedPastYield",
    Cell: ({ value }) => (
      <FullValueTooltip value={value}>
        <Text sx={cellText}>{value.toFormat(3)}</Text>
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
              {/* row.original.profitAndLoss ? (
              <Flex sx={{ alignItems: "center" }}>
               Profit / Loss:{" "}
               <Text sx={{ color: "text", pl: 1 }}>
                 <WithTooltip
                   side="bottom"
                   content="Performance of your YT balance since you were last flat. Includes all collected and uncollected past yield."
                 >
                   {smallValueFormat(row.original.profitAndLoss, 3)}%
                 </WithTooltip>
               </Text>
              </Flex>
            ) : null */}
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
      <FullValueTooltip value={value}>
        <Text sx={cellText}>{`${value.toFormat(4)} ${row.original.series.underlyingName}`}</Text>
      </FullValueTooltip>
    ),
  },
];

const lpShareColumns = [
  maturityColumn(
    "Maturity is the date (00:00 UTC) that Spaces' Principal Tokens mature, after which Space LPs can exit their liquidity position with principal protection in underlying terms."
  ),
  {
    Header: () => (
      <WithTooltip
        content={`The APY is calculated using the weighted average of the Target APY, Principal Token implied rate, and Space swap fees.`}
      >
        Pool APY
      </WithTooltip>
    ),
    accessor: "poolApy",
    Cell: ({ value }) => (
      <FullValueTooltip value={value}>
        <Text sx={cellText}>{value.toFormat(2)}%</Text>
      </FullValueTooltip>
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
  // {
  //   Header: () => (
  //     <WithTooltip
  //       side="top"
  //       content={`Cost basis is the amount of total underlying that was spent to acquire LP shares.`}
  //     >
  //       Cost Basis
  //     </WithTooltip>
  //   ),
  //   accessor: "costBasis",
  //   Cell: ({ value, row }) => (
  //     <FullValueTooltip value={value}>
  //       <Text sx={cellText}>{`${value.toFormat(3)} ${row.original.series.underlyingName}`}</Text>
  //     </FullValueTooltip>
  //   ),
  // },
  {
    Header: () => (
      <WithTooltip side="top" content={`The instantaneous valuation of your Space LP liquidity share.`}>
        Market Value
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
            {row.original.profitAndLoss ? (
              <Flex sx={{ alignItems: "center" }}>
                Profit / Loss:{" "}
                <Text sx={{ color: "text", pl: 1 }}>
                  <WithTooltip
                    content={`Performance of your ${row.original.series.targetName} Space LP liquidity share since you were last flat.`}
                  >
                    {smallValueFormat(row.original.profitAndLoss, 3)}% in {row.original.series.underlyingName}{" "}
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
      return <LPPositionAction lpshare={position} />;
  }
}

const actionColumn = {
  Header: "Actions",
  id: "actions",
  Cell: ({ row }) => <Box mt={-5}>{getActionElement(row.original)}</Box>,
};

function getColumns(kind: Kind): any[] {
  switch (kind) {
    case "yt":
      return ytColumns;
    case "pt":
      return ptColumns;
    case "lpshare":
      return lpShareColumns;
  }
}

interface PositionTablesProps {
  positions?: Position[];
  kind: Kind;
  showName?: boolean;
}

const DEFAULT_ROWS = [];

export default function PositionTables({
  positions,
  kind,
  showName,
}: PositionTablesProps): JSX.Element | null {
  const rows = useMemo(
    (): Position[] => positions?.filter((p) => p.kind === kind) ?? DEFAULT_ROWS,
    [positions, kind]
  );
  const emptyCopy = getEmptyCopy(kind);

  const columns = useMemo(() => {
    const cols = [...getColumns(kind), actionColumn];
    if (showName) cols.unshift(nameColumn);
    return cols;
  }, [kind, showName]);

  const table = useTable(
    {
      columns,
      data: rows,
      initialState: {},
    },
    useSortBy
  );

  if (!positions) {
    return <Spinner />;
  }

  return rows && rows.length > 0 ? (
    <table
      {...table.getTableProps()}
      sx={{ width: "100%", borderSpacing: 0, borderCollapse: "separate", mb: 4 }}
    >
      <thead>
        {table.headerGroups.map((headerGroup: any, i: number) => (
          <tr {...headerGroup.getHeaderGroupProps()} key={i}>
            {headerGroup.headers.map((column: any, ci: number) => (
              <th
                {...column.getHeaderProps(column.getSortByToggleProps())}
                sx={{
                  pl: ci === 0 ? 0 : [1, 2, 4],
                  pr: ci === headerGroup.headers.length - 1 ? [1, 2, 4] : 0,
                  pb: 4,
                  textAlign: ci === headerGroup.headers.length - 1 ? "center" : "left",
                  cursor: "default",
                }}
                key={column.Header}
              >
                <Text
                  variant="caps"
                  sx={{
                    display: "inline-flex",
                    color: "neutral",
                    cursor: column.canSort ? "pointer" : "default",
                  }}
                >
                  {column.render("Header")}
                  {column.isSorted ? (
                    <Flex sx={{ alignItems: "center", ml: 2 }}>
                      {column.isSortedDesc ? (
                        <Icon name="chevronDown" size={"1.2rem"} />
                      ) : (
                        <Icon name="chevronUp" size={"1.2rem"} />
                      )}
                    </Flex>
                  ) : null}
                </Text>
              </th>
            ))}
          </tr>
        ))}
      </thead>
      <tbody {...table.getTableBodyProps()}>
        {table.rows.map((row: any) => {
          table.prepareRow(row);
          const isMatured = dayjs().unix() >= row.original.series.maturity.unix();

          return (
            <tr
              {...row.getRowProps()}
              key={`${row.original.series.adapter}-${row.original.series.maturity}-${row.original.kind}`}
              sx={{
                backgroundColor: isMatured ? "backgroundHighlight" : "transparent",
              }}
            >
              {row.cells.map((cell: any, i: number) => (
                <td
                  {...cell.getCellProps()}
                  sx={{
                    borderTopLeftRadius: i === 0 ? "medium" : 0,
                    borderBottomLeftRadius: i === 0 ? "medium" : 0,
                    borderTopRightRadius: i === row.cells.length - 1 ? "medium" : 0,
                    borderBottomRightRadius: i === row.cells.length - 1 ? "medium" : 0,
                    py: 3,
                    px: [1, 2, 4],
                  }}
                  key={`${row.original.poolId}-${i}`}
                >
                  {cell.render("Cell")}
                </td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  ) : (
    <Flex
      sx={{
        flexDirection: "column",
        textAlign: "center",
        maxWidth: "68rem",
        width: "100%",
        mx: "auto",
        my: 8,
      }}
    >
      <Text sx={{ fontSize: 3 }}>{emptyCopy.title}</Text>
      <Text sx={{ fontSize: 2, color: "mutedNeutral", mt: 3 }}>{emptyCopy.body}</Text>
      <Flex sx={{ justifyContent: "center", alignItems: "center", mt: 6 }}>
        {emptyCopy.buttons.map((btn, i) => (
          <Fragment key={btn.text}>
            <Link href={btn.href}>
              <Button>{btn.text}</Button>
            </Link>
            {i !== emptyCopy.buttons.length - 1 && <Text sx={{ mx: 3 }}>or</Text>}
          </Fragment>
        ))}
      </Flex>
    </Flex>
  );
}
