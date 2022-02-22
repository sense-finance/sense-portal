/** @jsxImportSource theme-ui */
import { useMemo } from "react";
import Skeleton from "react-loading-skeleton";
import Link from "next/link";
import { useTable, useSortBy } from "react-table";
import { Box, Spinner, Text, Flex, ThemeUIStyleObject } from "theme-ui";

import WithTooltip from "@/components/WithTooltip";
import TokenIcon from "@/components/TokenIcon";
import Icon from "@/components/Icon";
import { Kind, Position } from "@/types/models";
import {
  ClaimPositionAction,
  HighlightData,
  ZeroPositionAction,
  LPPositionAction,
  FullValueTooltip,
} from "@/components/portfolio/Shared";
import { smallValueFormat, getTickerMetadata } from "@/lib/utils";
import { getNetwork } from "@/lib/network";
import { dayjs } from "@/lib/dayjs";
import Button from "@/components/Button";

interface EmptyCopy {
  title: string;
  body: string;
  buttons: { text: string; href: string }[];
}

function getEmptyCopy(kind: Kind): EmptyCopy {
  switch (kind) {
    case "zero":
      return {
        title: "You don't have any Zeros",
        body: "Zeros represent the principal portion of a yield-bearing asset and are purchased to lend at a fixed APY or go short the future APY.",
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
    case "claim":
      return {
        title: "You don't have any Claims",
        body: "Claims represent the yield portion of a yield-bearing asset and are purchased to long the future APY.",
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
        body: "Space LP shares represent a share of a Space AMM pool where Zeros and Claims of a particular series trade. Space LPs are principally protected and earn a variable yield.",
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
    return (
      <Link href={`/${getNetwork()}/rates/${series.targetName}`}>
        <Flex sx={{ display: "flex", alignItems: "center", cursor: "pointer" }}>
          <TokenIcon
            token={series.underlyingName}
            protocol={getTickerMetadata(series.targetName)?.icon}
            assetType={kind !== "lpshare" ? kind : undefined}
            scale={2.8}
          />
          <Text sx={{ fontSize: 2, ml: 2, fontWeight: "bold" }}>{series.targetName}</Text>
        </Flex>
      </Link>
    );
  },
};

const maturityColumn = {
  Header: () => (
    <WithTooltip
      side="top"
      content="Maturity is the date (00:00 UTC) that the asset matures, after which you can take appropriate actions to manage your matured position."
    >
      Maturity
    </WithTooltip>
  ),
  accessor: "series.maturity",
  Cell: ({ value }) => {
    const isMatured = dayjs().unix() >= value?.unix();

    return (
      <HighlightData
        title=""
        body={<Text sx={cellText}>{value.format("MMM Do, YYYY")}</Text>}
        info={
          <Text sx={{ color: isMatured ? "success" : "primary" }}>
            {isMatured ? "Matured" : value.fromNow()}
          </Text>
        }
      />
    );
  },
  sortType: sortMaturity,
};

const zeroColumns = [
  {
    Header: () => (
      <WithTooltip
        side="top"
        content={`Cost basis is the amount of total underlying that was spent to acquire Zeros.`}
      >
        Cost Basis
      </WithTooltip>
    ),
    accessor: "costBasis",
    Cell: ({ value, row }) => (
      <FullValueTooltip value={value}>
        <Text sx={cellText}>{`${value.toFormat(3)} ${row.original.series.underlyingName}`}</Text>
      </FullValueTooltip>
    ),
  },
  // {
  //   Header: () => (
  //     <WithTooltip
  //       side="top"
  //       content={
  //         <>
  //           The Zero implied future APY at which you&apos;d have to exit your balance to break even since you
  //           were last flat.
  //           <br />
  //           <br />
  //           Selling your balance when the position&apos;s implied future APY is above the Break-even APY will
  //           incur a loss.
  //           <br />
  //           <br />
  //           As yield accrues, the Break-even APY will automatically increase.
  //         </>
  //       }
  //     >
  //       Break-Even APY
  //     </WithTooltip>
  //   ),
  //   accessor: "breakEvenApy",
  //   Cell: ({ value }) =>
  //     value ? <Text sx={cellText}>{`${value.toFormat(3)}%`}</Text> : <Skeleton />,
  // },
  {
    Header: () => (
      <WithTooltip side="top" content="This is the APY implied by the current market price of the Zero.">
        Future Implied APY
      </WithTooltip>
    ),
    accessor: "impliedApy",
    Cell: ({ value }) => <Text sx={cellText}>{value.toFixed(2)}%</Text>,
  },
  {
    Header: "Balance",
    accessor: "balance",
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
        content={`The instantaneous valuation of your Zero balance. It may seem lower than usual when the series is mature but not yet settled.`}
      >
        Current Position
      </WithTooltip>
    ),
    accessor: "position",
    Cell: ({ value, row }) => (
      <HighlightData
        title=""
        body={
          <FullValueTooltip value={value}>
            <span>
              {value.toFormat(3)} {row.original.series.underlyingName}
            </span>
          </FullValueTooltip>
        }
        info={
          <>
            Profit / Loss:{" "}
            <Text sx={{ color: "text", pl: 1 }}>
              <WithTooltip
                side="bottom"
                content={`The amount of past yield that can be collected from your entire ${row.original.series.targetName} Claim balance right now. In other words, it's the unrealized accrued past yield.`}
              >
                {smallValueFormat(row.original.profitAndLoss, 3)}%
              </WithTooltip>
            </Text>
          </>
        }
      />
    ),
  },
  {
    Header: () => (
      <WithTooltip
        side="top"
        content={`The amount of value returned from redeeming Zeros on or after its maturity.`}
      >
        Future Position
      </WithTooltip>
    ),
    accessor: "futurePosition",
    Cell: ({ value, row }) => (
      <HighlightData
        title=""
        body={
          <FullValueTooltip value={value}>
            <span>
              {value.toFormat(3)} {row.original.series.underlyingName}
            </span>
          </FullValueTooltip>
        }
      />
    ),
  },
];

const claimColumns = [
  {
    Header: () => (
      <WithTooltip
        side="top"
        content={`Cost basis is the amount of total underlying that was spent to acquire Claims, minus any past yield collected from the position.`}
      >
        Cost Basis
      </WithTooltip>
    ),
    accessor: "costBasis",
    Cell: ({ value, row }) => (
      <FullValueTooltip value={value}>
        <Text sx={cellText}>
          {value.toFormat(3)} {row.original.series.underlyingName}
        </Text>
      </FullValueTooltip>
    ),
  },
  // {
  //   Header: () => (
  //     <WithTooltip
  //       side="top"
  //       content={
  //         <>
  //           The Claim implied future APY at which you&apos;d have to exit your balance to break even since you
  //           were last flat.
  //           <br />
  //           <br />
  //           Selling your balance when the position&apos;s implied future APY is below the Break-even APY will
  //           incur a loss.
  //           <br />
  //           <br />
  //           As yield accrues, the Break-even APY will automatically increase.
  //         </>
  //       }
  //     >
  //       Break-Even APY
  //     </WithTooltip>
  //   ),
  //   accessor: "breakEvenApy",
  //   Cell: ({ value }) =>
  //     value ? <Text sx={cellText}>{`${value.toFormat(3)}%`}</Text> : <Skeleton />,
  // },
  {
    Header: "Balance",
    accessor: "balance",
    Cell: ({ value }) => (
      <FullValueTooltip value={value}>
        <Text sx={cellText}>{value.toFormat(3)}</Text>
      </FullValueTooltip>
    ),
  },
  {
    Header: "Target Current APY",
    accessor: "apy",
    Cell: ({ value }) => <Text sx={cellText}>{value.toFixed(2)}%</Text>,
  },
  {
    Header: () => (
      <WithTooltip side="top" content="This is the APY implied by the current market price of the Zero.">
        Future Implied APY
      </WithTooltip>
    ),
    accessor: "impliedApy",
    Cell: ({ value }) => <Text sx={cellText}>{value.toFixed(2)}%</Text>,
  },
  {
    Header: () => (
      <WithTooltip
        side="top"
        content={`The amount of past yield that can be collected from your entire Claim balance right now. In other words, it's the accrued yield since the last time you collected.`}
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
      <WithTooltip side="top" content={`The instantaneous valuation of your Claim balance.`}>
        Current Position
      </WithTooltip>
    ),
    accessor: "position",
    Cell: ({ value, row }) =>
      value ? (
        <HighlightData
          title=""
          body={
            <FullValueTooltip value={value}>
              <span>
                {value.toFormat(3)} {row.original.series.underlyingName}
              </span>
            </FullValueTooltip>
          }
          info={
            <>
              Profit / Loss:{" "}
              <Text sx={{ color: "text", pl: 1 }}>
                <WithTooltip
                  side="bottom"
                  content={`Performance of your Claim balance since you were last flat.`}
                >
                  {smallValueFormat(row.original.profitAndLoss, 3)}%
                </WithTooltip>
              </Text>
            </>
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
            The amount of estimated future yield that can be collected from your entire Claim balance on or
            after its maturity, minus any past yield collected from the position.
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
        <Text sx={cellText}>{`${value.toFormat(3)} ${row.original.series.underlyingName}`}</Text>
      </FullValueTooltip>
    ),
  },
];

const lpShareColumns = [
  {
    Header: "Balance",
    accessor: "balance",
    Cell: ({ value }) => (
      <FullValueTooltip value={value}>
        <Text sx={cellText}>{value.toFormat(3)}</Text>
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
        content={`Cost basis is the amount of total underlying that was spent to acquire Claims, minus any past yield collected from the position.`}
      >
        Cost Basis
      </WithTooltip>
    ),
    accessor: "costBasis",
    Cell: ({ value, row }) => (
      <FullValueTooltip value={value}>
        <Text sx={cellText}>{`${value.toFormat(3)} ${row.original.series.underlyingName}`}</Text>
      </FullValueTooltip>
    ),
  },
  {
    Header: () => (
      <WithTooltip side="top" content={`The instantaneous valuation of your Space LP liquidity share.`}>
        Market Value
      </WithTooltip>
    ),
    accessor: "position",
    Cell: ({ value, row }) => (
      <HighlightData
        title=""
        body={
          <FullValueTooltip value={value}>
            <span>
              {value.toFormat(3)} {row.original.series.underlyingName}
            </span>
          </FullValueTooltip>
        }
        info={
          row.original.profitAndLoss ? (
            <>
              Profit / Loss:{" "}
              <Text sx={{ color: "text", pl: 1 }}>
                <WithTooltip
                  content={`Performance of your ${row.original.series.targetName} Space LP liquidity share since you were last flat.`}
                >
                  {smallValueFormat(row.original.profitAndLoss, 3)}% in {row.original.series.underlyingName}{" "}
                  terms
                </WithTooltip>
              </Text>
            </>
          ) : null
        }
      />
    ),
  },
];

function getActionElement(position: Position) {
  switch (position.kind) {
    case "claim":
      return <ClaimPositionAction claim={position} />;
    case "zero":
      return <ZeroPositionAction zero={position} />;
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
    case "claim":
      return claimColumns;
    case "zero":
      return zeroColumns;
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
    const cols = [maturityColumn, ...getColumns(kind), actionColumn];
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
    <table {...table.getTableProps()} sx={{ width: "100%", borderSpacing: 0, borderCollapse: "separate" }}>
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
        mt: 8,
      }}
    >
      <Text sx={{ fontSize: 3 }}>{emptyCopy.title}</Text>
      <Text sx={{ fontSize: 2, color: "mutedNeutral", mt: 3 }}>{emptyCopy.body}</Text>
      <Flex sx={{ justifyContent: "center", alignItems: "center", mt: 6 }}>
        {emptyCopy.buttons.map((btn, i) => (
          <>
            <Link href={btn.href}>
              <Button>{btn.text}</Button>
            </Link>
            {i !== emptyCopy.buttons.length - 1 && <Text sx={{ mx: 3 }}>or</Text>}
          </>
        ))}
      </Flex>
    </Flex>
  );
}
