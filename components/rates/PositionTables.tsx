/** @jsxImportSource theme-ui */
import { useMemo } from "react";
import Skeleton from "react-loading-skeleton";
import { useTable, useSortBy } from "react-table";
import { Box, Spinner, Text } from "theme-ui";

import WithTooltip from "@/components/WithTooltip";
import Icon from "@/components/Icon";
import { Kind, Position } from "@/types/models";
import {
  ClaimPositionAction,
  HighlightData,
  ZeroPositionAction,
  LPPositionAction,
} from "@/components/rates/Shared";
import { smallValueFormat } from "@/lib/utils";
import { dayjs } from "@/lib/dayjs";
import { darken, lighten } from "@theme-ui/color";

function sortMaturity(rowA: any, rowB: any, columnId: string | number) {
  return rowA.values[columnId].unix() - rowB.values[columnId].unix();
}

const maturityColumn = {
  Header: () => (
    <WithTooltip
      side="top"
      content="Maturity is the date (00:00 UTC) that the asset matures, after which you can take appropriate actions to manage your matured position."
    >
      Maturity
    </WithTooltip>
  ),
  accessor: "maturity",
  Cell: ({ value }) => {
    const isMatured = dayjs().unix() >= value?.unix();

    return value ? (
      <HighlightData
        title=""
        body={<Text sx={{ fontWeight: "bold" }}>{value.format("MMM Do, YYYY")}</Text>}
        info={
          <Text sx={{ color: isMatured ? darken("green", 0.1) : "default" }}>
            {isMatured ? "Matured" : value.fromNow()}
          </Text>
        }
      />
    ) : (
      <Skeleton />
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
    Cell: ({ value, row }) =>
      value ? (
        <Text sx={{ fontWeight: "bold" }}>{`${value.toFormat(3)} ${row.original.underlying}`}</Text>
      ) : (
        <Skeleton />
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
  //     value ? <Text sx={{ fontWeight: "bold" }}>{`${value.toFormat(3)}%`}</Text> : <Skeleton />,
  // },
  {
    Header: "Balance",
    accessor: "balance",
    Cell: ({ value }) =>
      value ? <Text sx={{ fontWeight: "bold" }}>{value.toFormat(3)}</Text> : <Skeleton />,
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
    Cell: ({ value, row }) =>
      value ? (
        <HighlightData
          title=""
          body={`${value.toFormat(3)} ${row.original.underlying}`}
          info={
            <>
              Profit / Loss:{" "}
              <Text sx={{ color: "text", pl: 1 }}>
                <WithTooltip
                  side="bottom"
                  content={`The amount of past yield that can be collected from your entire ${row.original.target} Claim balance right now. In other words, it's the unrealized accrued past yield.`}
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
        side="top"
        content={`The amount of value returned from redeeming Zeros on or after its maturity.`}
      >
        Future Position
      </WithTooltip>
    ),
    accessor: "futurePosition",
    Cell: ({ value, row }) =>
      value ? (
        <HighlightData title="" body={`${value.toFormat(3)} ${row.original.underlying}`} />
      ) : (
        <Skeleton />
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
    Cell: ({ value, row }) =>
      value ? (
        <Text sx={{ fontWeight: "bold" }}>{`${value.toFormat(3)} ${row.original.underlying}`}</Text>
      ) : (
        <Skeleton />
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
  //     value ? <Text sx={{ fontWeight: "bold" }}>{`${value.toFormat(3)}%`}</Text> : <Skeleton />,
  // },
  {
    Header: "Balance",
    accessor: "balance",
    Cell: ({ value }) =>
      value ? <Text sx={{ fontWeight: "bold" }}>{value.toFormat(3)}</Text> : <Skeleton />,
  },
  {
    Header: "Target Current APY",
    accessor: "apy",
    Cell: ({ value }) =>
      value ? <Text sx={{ fontWeight: "bold" }}>{`${value.toFixed(2)}%`}</Text> : <Skeleton />,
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
    Cell: ({ value }) =>
      value ? <Text sx={{ fontWeight: "bold" }}>{value.toFormat(3)}</Text> : <Skeleton />,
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
          body={`${value.toFormat(3)} ${row.original.underlying}`}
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
    Cell: ({ value, row }) =>
      value ? (
        <HighlightData
          title=""
          body={`${value.toFormat(3)} ${row.original.underlying}`}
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
];

const lpShareColumns = [
  {
    Header: "Balance",
    accessor: "balance",
    Cell: ({ value }) =>
      value ? <Text sx={{ fontWeight: "bold" }}>{value.toFormat(3)}</Text> : <Skeleton />,
  },
  {
    Header: () => (
      <WithTooltip side="top" content={`Your relative liquidity contribution to the Space Pool.`}>
        Share
      </WithTooltip>
    ),
    accessor: "share",
    Cell: ({ value }) =>
      value ? <Text sx={{ fontWeight: "bold" }}>{`${value.toFormat(6)}%`}</Text> : <Skeleton />,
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
    Cell: ({ value, row }) =>
      value ? (
        <Text sx={{ fontWeight: "bold" }}>{`${value.toFormat(3)} ${row.original.underlying}`}</Text>
      ) : (
        <Skeleton />
      ),
  },
  {
    Header: () => (
      <WithTooltip side="top" content={`The instantaneous valuation of your Space LP liquidity share.`}>
        Market Value
      </WithTooltip>
    ),
    accessor: "position",
    Cell: ({ value, row }) =>
      value ? (
        <HighlightData
          title=""
          body={`${value.toFormat(3)} ${row.original.underlying}`}
          info={
            row.original.profitAndLoss ? (
              <>
                Profit / Loss:{" "}
                <Text sx={{ color: "text", pl: 1 }}>
                  <WithTooltip
                    content={`Performance of your ${row.original.target} Space LP liquidity share since you were last flat.`}
                  >
                    {smallValueFormat(row.original.profitAndLoss, 3)}% in {row.original.underlying} terms
                  </WithTooltip>
                </Text>
              </>
            ) : null
          }
        />
      ) : (
        <Skeleton />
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
  Header: () => <div sx={{ textAlign: "center", cursor: "default" }}>Actions</div>,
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

function getHumanReadableKind(kind: Kind): string {
  switch (kind) {
    case "claim":
      return "Claim";
    case "zero":
      return "Zero";
    case "lpshare":
      return "LP Share";
  }
}

interface PositionTablesProps {
  positions?: Position[];
  kind: Kind;
}

const DEFAULT_ROWS = [];

export default function PositionTables({ positions, kind }: PositionTablesProps): JSX.Element | null {
  const rows = useMemo(
    (): Position[] => positions?.filter((p) => p.kind === kind) ?? DEFAULT_ROWS,
    [positions, kind]
  );

  const columns = useMemo(() => {
    return [maturityColumn, ...getColumns(kind), actionColumn];
  }, [kind]);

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
      <thead sx={{ borderBottom: "0.1rem solid #E6E8EC" }}>
        {table.headerGroups.map((headerGroup: any, i: number) => (
          <tr {...headerGroup.getHeaderGroupProps()} key={i}>
            {headerGroup.headers.map((column: any) => (
              <th
                {...column.getHeaderProps(column.getSortByToggleProps())}
                sx={{
                  p: 3,
                  px: [1, 2, 4],
                  textAlign: "left",
                  cursor: "default !important",
                }}
                key={column.Header}
              >
                <Text
                  sx={{
                    color: "headerGray",
                    fontWeight: "body",
                    fontSize: [1, 2],
                    cursor: column.disableSortBy ? "default" : "pointer",
                  }}
                >
                  {column.render("Header")}
                  {column.isSorted ? (
                    <span sx={{ alignItems: "center", ml: 2 }}>
                      {column.isSortedDesc ? (
                        <Icon name="chevronDown" size={"1.2rem"} />
                      ) : (
                        <Icon name="chevronUp" size={"1.2rem"} />
                      )}
                    </span>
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
          const isMatured = dayjs().unix() >= row.original.maturity.unix();

          return (
            <tr
              {...row.getRowProps()}
              key={row.original.maturity ?? row.original}
              sx={{
                backgroundColor: isMatured ? lighten("green", 0.4) : "transparent",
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
                    p: 3,
                    px: [1, 2, 4],
                  }}
                  key={`${row.original.id}-${i}`}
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
    <div>You have no {getHumanReadableKind(kind)} positions</div>
  );
}
