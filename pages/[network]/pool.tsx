/** @jsxImportSource theme-ui */
import { useMemo } from "react";
import { Box, Text, Button, Flex, Heading, Card } from "theme-ui";
import Image from "next/image";
import Head from "next/head";
import { useTable, useSortBy, usePagination } from "react-table";
import { useHotkeys } from "react-hotkeys-hook";
import { useBreakpointIndex } from "@theme-ui/match-media";
import { Stack } from "raam";

import { usePools } from "@/lib/hooks/chainQueries";
import { fadeIn } from "@/lib/animation/keyframes";
import PrimaryLayout from "@/components/Layouts/Primary";
import Icon from "@/components/Icon";
import Tooltip from "@/components/Tooltip";
import KeyboardKey from "@/components/KeyboardKey";

function SpaceCell({ value }): JSX.Element {
  return (
    <Flex
      sx={{
        justifyContent: "flex-start",
        alignItems: "center",
      }}
    >
      <Text sx={{ fontWeight: "bold", fontSize: 2, position: "relative", whiteSpace: "nowrap" }}>
        z{value} - {value}
      </Text>
    </Flex>
  );
}

export default function Pool(): React.ReactNode {
  const bpi = useBreakpointIndex();
  const { pools } = usePools();

  const rows = useMemo(() => {
    return pools ?? [];
  }, [pools]);

  const columns = useMemo(() => {
    const unfiltered = [
      {
        Header: "Space",
        accessor: "targetName",
        Cell: SpaceCell,
      },
      {
        Header: "TVL",
        accessor: "tvl",
        Cell: ({ value }) => {
          return <Text sx={{ fontWeight: "bold" }}>${value.div(1000).toFormat(1)}K</Text>;
        },
      },
      {
        Header: "Maturity",
        accessor: "series.maturity",
        Cell: ({ value }) => {
          return <Text sx={{ fontWeight: "bold" }}>{value.format("MMM Do, YYYY")}</Text>;
        },
      },
    ];

    return unfiltered;
  }, [rows, bpi]);

  const table = useTable(
    {
      columns,
      data: rows,
      initialState: {
        pageSize: 10,
        sortBy: [
          {
            id: "current",
            desc: true,
          },
        ],
      },
    },
    useSortBy,
    usePagination
  );

  useHotkeys(
    "j",
    () => {
      if (table.canNextPage) table.nextPage();
    },
    {},
    [table.canNextPage, table.nextPage, table.pageIndex]
  );

  useHotkeys(
    "k",
    () => {
      if (table.canPreviousPage) table.previousPage();
    },
    {},
    [table.canNextPage, table.nextPage, table.pageIndex]
  );

  return (
    <PrimaryLayout showFooter={false} showHeader={false}>
      <Head>
        <title>Pool Overview</title>
      </Head>
      <div
        sx={{
          top: 72,
          left: 0,
          right: 0,
          zIndex: 0,
          height: ["50.0rem", "50.0rem", "50.0rem", "50.0rem", "60.0rem"],
          position: "absolute",
        }}
      >
        <Image src="/images/hero-gradient-3.png" layout="fill" loading="eager" quality={50} />
      </div>

      <Flex sx={{ my: 8, mt: [3, 8], pt: 5, zIndex: 1, justifyContent: "center" }}>
        <Card
          sx={{
            variant: "card.page",
            animation: `${fadeIn} 750ms ease`,
            maxWidth: "128.0rem",
            px: [2, 4, 6, 8, 9],
            py: [3, 8, 8, 8, 8],
            mx: [0, 0, 0, 8, 9],
            zIndex: 1,
          }}
        >
          <Box sx={{ width: "100%", textAlign: "center", mt: 5, mb: [3, 5] }}>
            <Heading
              as="h1"
              sx={{ fontSize: ["2.8rem", "4.0rem", "4.8rem"], zIndex: 1, position: "relative" }}
            >
              Overview of all active Spaces
            </Heading>
          </Box>
          <table {...table.getTableProps()} sx={{ width: "100%", borderSpacing: 0 }}>
            <thead sx={{ borderBottom: "0.1rem solid #E6E8EC" }}>
              {table.headerGroups.map((headerGroup: any, i: number) => (
                <tr {...headerGroup.getHeaderGroupProps()} key={i}>
                  {headerGroup.headers.map((column: any, j: number) => (
                    <th
                      {...column.getHeaderProps(column.getSortByToggleProps())}
                      sx={{
                        p: 3,
                        px: [1, 2, 4],
                        textAlign: "left",
                        cursor: "default !important",
                      }}
                      key={`${i}${j}`}
                    >
                      <Text
                        sx={{ color: "#777E90", fontWeight: "body", fontSize: [1, 2], cursor: "pointer" }}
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
              {table.page.map((row: any) => {
                table.prepareRow(row);

                return (
                  <tr
                    {...row.getRowProps()}
                    key={row.values.space}
                    title={`${row.values.space} details page`}
                    sx={{
                      transition: "background 0.15s ease",
                      "&:hover": {
                        bg: "muted",
                        cursor: "pointer",
                      },
                      "td:first-of-type": {
                        borderTopLeftRadius: "medium",
                        borderBottomLeftRadius: "medium",
                      },
                      "td:last-of-type": {
                        borderTopRightRadius: "medium",
                        borderBottomRightRadius: "medium",
                      },
                    }}
                  >
                    {row.cells.map((cell: any, i: number) => (
                      <td
                        {...cell.getCellProps()}
                        sx={{
                          p: 3,
                          px: [1, 2, 4],
                          transition: "opacity 0.2s ease",
                        }}
                        key={i}
                      >
                        {cell.render("Cell")}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>

          <Flex sx={{ mx: 3, mt: 4, justifyContent: ["center", "flex-end"] }}>
            <Box>
              <Button
                sx={{
                  backgroundColor: "inherit",
                  color: "text",
                  width: "fit-content",
                  px: 3,
                  py: 1,
                  borderRadius: "roundish",
                  "&:hover": {
                    backgroundColor: "muted",
                  },
                  "&:disabled": {
                    opacity: 0.5,
                    cursor: "default",
                    border: "none",
                    "&:hover": {
                      backgroundColor: "transparent",
                    },
                  },
                }}
                onClick={table.previousPage}
                disabled={!table.canPreviousPage}
              >
                <Icon name="chevronLeft" size={["1.6rem", "1.2rem"]} />
              </Button>{" "}
              <Button
                sx={{
                  backgroundColor: "inherit",
                  color: "text",
                  width: "fit-content",
                  px: 3,
                  py: 1,
                  borderRadius: "roundish",
                  "&:hover": {
                    backgroundColor: "muted",
                  },
                  "&:disabled": {
                    opacity: 0.5,
                    cursor: "default",
                    border: "none",
                    "&:hover": {
                      backgroundColor: "transparent",
                    },
                  },
                }}
                onClick={table.nextPage}
                disabled={!table.canNextPage}
              >
                <Icon name="chevronRight" size={["1.6rem", "1.2rem"]} />
              </Button>{" "}
              <Flex
                sx={{ display: "inline-flex", alignItems: "center", color: "text", fontSize: ["1.8rem", 2] }}
              >
                <span sx={{ pl: 2 }}>
                  Page <strong>{table.state.pageIndex + 1} </strong>of{" "}
                  <strong>{Math.max(table.pageCount, 1)}</strong>{" "}
                </span>
                {bpi > 0 ? (
                  <Flex sx={{ ml: 2 }}>
                    <Tooltip
                      sx={{
                        width: "18rem",
                        borderRadius: "medium",
                      }}
                      content={
                        <Stack gap={2}>
                          <strong sx={{ fontSize: 2 }}>Shortcuts</strong>
                          <Stack gap={2}>
                            <Flex sx={{ justifyContent: "space-between", alignItems: "center" }}>
                              Next page
                              <KeyboardKey>j</KeyboardKey>
                            </Flex>
                            <Flex sx={{ justifyContent: "space-between", alignItems: "center" }}>
                              Previous page
                              <KeyboardKey>k</KeyboardKey>
                            </Flex>
                          </Stack>
                        </Stack>
                      }
                    >
                      <Icon name="info" sx={{ mb: "0.2rem", color: "text", opacity: 0.75 }} />
                    </Tooltip>
                  </Flex>
                ) : null}
              </Flex>
            </Box>
          </Flex>
        </Card>
      </Flex>
    </PrimaryLayout>
  );
}
