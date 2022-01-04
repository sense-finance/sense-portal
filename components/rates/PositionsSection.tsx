/** @jsxImportSource theme-ui */
import { useMemo, useState, useReducer, FC } from "react";
import Skeleton from "react-loading-skeleton";
import { useTable, useSortBy } from "react-table";
import { Box, Flex, Text, Button } from "theme-ui";

import { ZeroCard, ClaimCard, PoolPositionCard } from "@/components/portfolio/PositionCard";
import { Position } from "@/types/models";
import * as Radio from "@/components/RadioGroup";
import WithTooltip from "@/components/WithTooltip";
import Icon from "@/components/Icon";
import {
  ClaimPositionAction,
  HighlightData,
  ZeroPositionAction,
  LPPositionAction,
} from "@/components/rates/Shared";
import { smallValueFormat } from "@/lib/utils";

type Kind = Position["kind"];

const DEFAULT_KIND: Kind = "claim";
const PAGE_SIZE = 99999;

interface PositionCardsProps {
  positions?: Position[];
}

function PositionCards({ positions }: PositionCardsProps): JSX.Element {
  return (
    <>
      {!positions ? (
        <Flex sx={{ flexWrap: "wrap", gap: "5rem" }}>
          {[...new Array(4)].map((_, i) => (
            <Skeleton key={i} width="100%" height="44rem" sx={{ minWidth: "25rem" }} />
          ))}
        </Flex>
      ) : positions.length === 0 ? (
        <div>You have no positions</div>
      ) : (
        <Flex sx={{ flexWrap: "wrap", gap: "5rem" }}>
          {positions.map((p) => {
            const props = {
              key: `${p.target}-${p.kind}-${p.maturity}`,
              sx: { flex: "0 0 auto" },
            };

            switch (p.kind) {
              case "claim":
                return <ClaimCard claim={p} {...props} hideBuy />;
              case "zero":
                return <ZeroCard zero={p} {...props} hideBuy />;
              case "lpshare":
                return <PoolPositionCard position={p} key={p.address} sx={{ flex: "0 0 auto" }} />;
            }
          })}
        </Flex>
      )}
    </>
  );
}

function sortMaturity(rowA: any, rowB: any, columnId: string | number) {
  return rowA.values[columnId].unix() - rowB.values[columnId].unix();
}

function ActionsCell({ row }): JSX.Element {
  const [isOpen, toggleIsOpen] = useReducer((prevIsOpen) => !prevIsOpen, false);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    toggleIsOpen();
  };

  return (
    <>
      <Button variant="primaryOutline" sx={{ px: 4, py: 1, m: "0 auto" }} onClick={handleClick}>
        Open Position
      </Button>
    </>
  );
}

const DEFAULT_ROWS = [];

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
  Cell: ({ value }) =>
    value ? <Text sx={{ fontWeight: "bold" }}>{value.format("MMM Do, YYYY")}</Text> : <Skeleton />,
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
  {
    Header: () => (
      <WithTooltip
        side="top"
        content={
          <>
            The Zero implied future APY at which you&apos;d have to exit your balance to break even since you
            were last flat.
            <br />
            <br />
            Selling your balance when the position&apos;s implied future APY is above the Break-even APY will
            incur a loss.
            <br />
            <br />
            As yield accrues, the Break-even APY will automatically increase.
          </>
        }
      >
        Break-Even APY
      </WithTooltip>
    ),
    accessor: "breakEvenApy",
    Cell: ({ value }) =>
      value ? <Text sx={{ fontWeight: "bold" }}>{`${value.toFormat(3)}%`}</Text> : <Skeleton />,
  },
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
        <HighlightData sx={{ mt: 4 }} title="" body={`${value.toFormat(3)} ${row.original.underlying}`} />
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
  {
    Header: () => (
      <WithTooltip
        side="top"
        content={
          <>
            The Claim implied future APY at which you&apos;d have to exit your balance to break even since you
            were last flat.
            <br />
            <br />
            Selling your balance when the position&apos;s implied future APY is below the Break-even APY will
            incur a loss.
            <br />
            <br />
            As yield accrues, the Break-even APY will automatically increase.
          </>
        }
      >
        Break-Even APY
      </WithTooltip>
    ),
    accessor: "breakEvenApy",
    Cell: ({ value }) =>
      value ? <Text sx={{ fontWeight: "bold" }}>{`${value.toFormat(3)}%`}</Text> : <Skeleton />,
  },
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
      <WithTooltip side="top" content={`Your relative liquidity contribution to the Space Pool`}>
        Share
      </WithTooltip>
    ),
    accessor: "share",
    Cell: ({ value, row }) =>
      value ? (
        <Text sx={{ fontWeight: "bold" }}>{`${value.toFormat(6)} ${row.original.underlying}`}</Text>
      ) : (
        <Skeleton />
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
    Cell: ({ value, row }) =>
      value ? (
        <Text sx={{ fontWeight: "bold" }}>{`${value.toFormat(3)} ${row.original.underlying}`}</Text>
      ) : (
        <Skeleton />
      ),
  },
  {
    Header: () => (
      <WithTooltip
        side="top"
        content={
          <>
            The Claim implied future APY at which you&apos;d have to exit your balance to break even since you
            were last flat.
            <br />
            <br />
            Selling your balance when the position&apos;s implied future APY is below the Break-even APY will
            incur a loss.
            <br />
            <br />
            As yield accrues, the Break-even APY will automatically increase.
          </>
        }
      >
        Break-Even APY
      </WithTooltip>
    ),
    accessor: "breakEvenApy",
    Cell: ({ value }) =>
      value ? <Text sx={{ fontWeight: "bold" }}>{`${value.toFormat(3)}%`}</Text> : <Skeleton />,
  },
  {
    Header: "Target Current APY",
    accessor: "apy",
    Cell: ({ value }) =>
      value ? <Text sx={{ fontWeight: "bold" }}>{`${value.toFixed(2)}%`}</Text> : <Skeleton />,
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
  Cell: ({ row }) => getActionElement(row.original),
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
}

function PositionTables({ positions, kind }: PositionTablesProps): JSX.Element | null {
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
      initialState: { pageSize: PAGE_SIZE },
    },
    useSortBy
  );

  return positions && positions.length > 0 ? (
    <table {...table.getTableProps()} sx={{ width: "100%", borderSpacing: 0 }}>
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
          return (
            <tr {...row.getRowProps()} key={row.original.id ?? row.original}>
              {row.cells.map((cell: any, i: number) => (
                <td
                  {...cell.getCellProps()}
                  sx={{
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
  ) : null;
}

interface RadioItem extends Radio.ItemProps {
  kind: Kind;
  selected: boolean;
}

function KindRadioItem({ kind, children, ...props }: Omit<RadioItem, "value">): JSX.Element {
  return (
    <Radio.Item {...props} value={kind}>
      {children}
    </Radio.Item>
  );
}

interface PositionsSectionProps {
  positions?: Position[];
}

export default function PositionsSection({ positions }: PositionsSectionProps): JSX.Element {
  const [isTableView, toggleIsTableView] = useReducer((prevIsTableView) => !prevIsTableView, false);
  const [kind, setKind] = useState<Kind>(DEFAULT_KIND);

  const handleKindChange = (newKind: Kind) => setKind(newKind);

  return (
    <>
      <Flex sx={{ justifyContent: "space-between", alignItems: "center" }}>
        {isTableView ? (
          <Flex
            sx={{
              border: "0.1rem solid",
              borderColor: "border",
              borderRadius: "small",
              justifyContent: "space-between",
            }}
          >
            <Radio.Root
              value={kind}
              onValueChange={handleKindChange}
              defaultValue={DEFAULT_KIND}
              aria-label="Select Position Kind"
              sx={{ variant: "tab.group", borderBottom: "none" }}
            >
              <KindRadioItem kind="claim" selected={kind === "claim"}>
                Claims
              </KindRadioItem>
              <KindRadioItem kind="zero" selected={kind === "zero"}>
                Zeros
              </KindRadioItem>
              <KindRadioItem kind="lpshare" selected={kind === "lpshare"}>
                LP Shares
              </KindRadioItem>
            </Radio.Root>
          </Flex>
        ) : (
          <div />
        )}

        <Flex
          sx={{
            border: "0.1rem solid",
            borderColor: "border",
            borderRadius: "small",
            justifyContent: "space-between",
          }}
        >
          <Radio.Root
            value={isTableView ? "tables" : "cards"}
            onValueChange={toggleIsTableView}
            aria-label="Change Layout"
            sx={{ variant: "tab.group", borderBottom: "none" }}
          >
            <Radio.Item value="cards" selected={!isTableView}>
              Cards
            </Radio.Item>
            <Radio.Item value="tables" selected={isTableView}>
              Table
            </Radio.Item>
          </Radio.Root>
        </Flex>
      </Flex>
      <Box pt={5}>
        {isTableView ? (
          <PositionTables positions={positions} kind={kind} />
        ) : (
          <PositionCards positions={positions} />
        )}
      </Box>
    </>
  );
}
