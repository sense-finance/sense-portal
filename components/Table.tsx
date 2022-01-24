/** @jsxImportSource theme-ui */
import { Text } from "theme-ui";

import Icon from "@/components/Icon";

interface TableProps {
  table: any;
  disablePointerEvents?: boolean;
}

export function Table({ table, disablePointerEvents }: TableProps): JSX.Element {
  return (
    <table
      {...table.getTableProps()}
      sx={{ width: "100%", borderSpacing: 0, pt: 5, borderCollapse: "separate" }}
    >
      <thead>
        {table.headerGroups.map((headerGroup: any, i: number) => (
          <tr {...headerGroup.getHeaderGroupProps()} key={i}>
            {headerGroup.headers.map((column: any) => (
              <th
                {...column.getHeaderProps(column.getSortByToggleProps())}
                sx={{
                  py: 2,
                  textAlign: "left",
                  pointerEvents: disablePointerEvents ? "none" : "auto",
                }}
                key={column.Header}
              >
                <Text
                  sx={{
                    color: "#838991",
                    letterSpacing: "0.075rem",
                    textTransform: "uppercase",
                    fontWeight: "body",
                    fontSize: 1,
                    cursor: column.disableSortBy ? "default" : "pointer",
                  }}
                >
                  {column.render("Header")}
                  {column.isSorted ? (
                    <span sx={{ alignItems: "center", ml: 2 }}>
                      <Icon name={column.isSortedDesc ? "chevronDown" : "chevronUp"} size={"1.2rem"} />
                    </span>
                  ) : null}
                </Text>
              </th>
            ))}
          </tr>
        ))}
      </thead>
      <tbody {...table.getTableBodyProps()}>
        {table.page.map((row: any, ridx: number) => {
          const key = row.original.series
            ? `${row.original.series.target}-${row.original.series.maturity}`
            : ridx;
          table.prepareRow(row);

          return (
            <tr
              {...row.getRowProps()}
              key={key}
              sx={{
                transition: "box-shadow 0.1s ease-in-out",
                "&:hover": {
                  backgroundColor: "transparent",
                  // We have to leave this set, because even though `tr` elements
                  // don't support border-radius, if we set a box-shadow to the
                  // `tr` element, then the shadow does take the border-radius
                  // into account.
                  borderRadius: "roundish",
                  boxShadow: "tableRow",
                },
              }}
            >
              {row.cells.map((cell: any, cidx: number) => (
                <td
                  {...cell.getCellProps()}
                  sx={{
                    py: [3, 3, 3, 4],
                    px: cidx === 0 ? [3, 3, 3, 4] : 0,
                    borderTopLeftRadius: cidx === 0 ? "roundish" : 0,
                    borderBottomLeftRadius: cidx === 0 ? "roundish" : 0,
                    borderTopRightRadius: cidx === row.cells.length - 1 ? "roundish" : 0,
                    borderBottomRightRadius: cidx === row.cells.length - 1 ? "roundish" : 0,
                    overflow: "hidden",
                  }}
                  key={`${key}-${cidx}`}
                >
                  {cell.render("Cell")}
                </td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
