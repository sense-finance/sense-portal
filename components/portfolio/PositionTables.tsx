/** @jsxImportSource theme-ui */
import { Fragment, useMemo } from "react";
import Link from "next/link";
import { useTable, useSortBy } from "react-table";
import { Spinner, Text, Flex } from "theme-ui";

import Icon from "@/components/Icon";
import { Kind, Position } from "@/types/models";
import { getNetwork } from "@/lib/network";
import { dayjs } from "@/lib/dayjs";
import Button from "@/components/Button";
import { actionColumn, lpShareColumns, nameColumn, ptColumns, ytColumns } from "./PositionTableColumns";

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
    case "autoroller":
      return {
        title: "You don't have any Rolling Liquidity Vault (RLV) Shares",
        body: "RLV shares represent a share of an auto-roller pool where Principal Tokens and Yield Tokens of a particular series trade. When the currently owned series matures, liquidity automatically rolls into the next series without RLV holders having to take an action. RLV liquidity providers are principally protected and earn a variable yield.",
        buttons: [
          {
            text: "Add liquidity to a Rolling Liquidity Vault",
            href: `/${getNetwork()}/pool`,
          },
        ],
      };
  }
}

function getColumns(kind: Kind): any[] {
  switch (kind) {
    case "yt":
      return ytColumns;
    case "pt":
      return ptColumns;
    case "lpshare":
      return lpShareColumns;
    case "autoroller":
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
    (): Position[] =>
      positions?.filter((p) => {
        if (kind === "lpshare") {
          return ["lpshare", "autoroller"].includes(p.kind);
        }

        return p.kind === kind;
      }) ?? DEFAULT_ROWS,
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
                  pl: ci === 0 ? 0 : [1, 2, 3],
                  pr: ci === headerGroup.headers.length - 1 ? [1, 2, 3] : 0,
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
                    px: [1, 2, 3],
                    whiteSpace: "nowrap",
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
