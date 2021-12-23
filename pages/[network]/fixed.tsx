/** @jsxImportSource theme-ui */
import { useMemo } from "react";
import BigNumber from "bignumber.js";
import useSWR from "swr";
import { Box, Text, Button, Flex, Heading, Card } from "theme-ui";
import Image from "next/image";
import Head from "next/head";
import { useTable, useSortBy, usePagination } from "react-table";
import { useHotkeys } from "react-hotkeys-hook";
import { useBreakpointIndex } from "@theme-ui/match-media";
import { Stack } from "raam";

import { SeriesInitialized } from "@/types/models";
import { getTargetPerZero, getScale, getImpreciseImpliedRate, getSeries } from "@/lib/api/chain";
import { getTargetUnderlying, getTickerMetadata } from "@/lib/utils";
import { getContractByAddressAndAbi } from "@/lib/contracts";
import { fadeIn } from "@/lib/animation/keyframes";
import PrimaryLayout from "@/components/Layouts/Primary";
import Icon from "@/components/Icon";
import TokenIcon from "@/components/TokenIcon";
import KeyboardKey from "@/components/KeyboardKey";
import Tooltip from "@/components/Tooltip";
import Skeleton from "react-loading-skeleton";

const PAGE_SIZE = 10;

function sortMaturity(rowA: any, rowB: any, columnId: string | number) {
  return rowA.values[columnId].unix() - rowB.values[columnId].unix();
}

function sortRate(rowA: any, rowB: any, columnId: string | number) {
  if (!rowA.values[columnId]) return 0;
  return rowA.values[columnId].minus(rowB.values[columnId]).toNumber();
}

export default function Fixed(): JSX.Element {
  const bpi = useBreakpointIndex();

  const rates = useSWR<(SeriesInitialized & { targetName: string; impliedRate: BigNumber })[]>(
    `fixed-rates`,
    async () => {
      const series = await getSeries({ onlyActive: true });
      return Promise.all(
        series.map(async (series) => {
          const target = await getContractByAddressAndAbi(series.target, "Token");
          const name = await target.name();
          const targetPerZero = await getTargetPerZero(series);
          const scale = await getScale(series);
          return {
            ...series,
            targetName: name,
            impliedRate: getImpreciseImpliedRate(
              targetPerZero.times(scale),
              new BigNumber(1),
              series.maturity
            ),
          };
        })
      );
    }
  );

  const rows = useMemo(() => {
    return rates.data ?? [...Array(PAGE_SIZE).keys()];
  }, [rates]);

  const columns = useMemo(() => {
    const unfiltered = [
      {
        Header: "Principal Token",
        id: "target",
        accessor: "targetName",
        Cell: ({ value }) =>
          value ? (
            <Flex sx={{ alignItems: "center" }}>
              <TokenIcon
                token={getTargetUnderlying(value) ?? value}
                protocol={getTickerMetadata(value)?.icon}
                scale={3}
                sx={{ mr: 3, mt: -1 }}
              />{" "}
              {value}
            </Flex>
          ) : (
            <Skeleton />
          ),
      },
      {
        Header: "Fixed Rate",
        accessor: "impliedRate",
        sortType: sortRate,
        Cell: ({ value }) =>
          value ? <Text sx={{ fontWeight: "bold" }}>{value.toFormat(3)}%</Text> : <Skeleton />,
      },
      {
        Header: "Maturity",
        accessor: "maturity",
        Cell: ({ value }) =>
          value ? <Text sx={{ fontWeight: "bold" }}>{value.format("MMM Do, YYYY")}</Text> : <Skeleton />,
        sortType: sortMaturity,
      },
    ];

    return unfiltered;
  }, []);

  const table = useTable(
    {
      columns,
      data: rows,
      initialState: {
        pageSize: PAGE_SIZE,
        sortBy: [
          {
            id: "impliedRate",
            desc: true,
          },
        ],
      },
    },
    useSortBy,
    usePagination
  );

  useHotkeys(
    "right",
    () => {
      if (table.canNextPage) table.nextPage();
    },
    {},
    [table.canNextPage, table.nextPage, table.pageIndex]
  );

  useHotkeys(
    "left",
    () => {
      if (table.canPreviousPage) table.previousPage();
    },
    {},
    [table.canNextPage, table.nextPage, table.pageIndex]
  );

  return (
    <PrimaryLayout showFooter={false} showHeader={false}>
      <Head>
        <title>Fixed Rates</title>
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
            flex: 1,
            variant: "card.page",
            animation: `${fadeIn} 750ms ease`,
            maxWidth: "128.0rem",
            px: [2, 4, 6, 7, 7],
            py: [3, 8, 8, 8, 8],
            mx: [0, 0, 0, 7, 7],
            zIndex: 1,
          }}
        >
          <Box sx={{ width: "100%", textAlign: "center", mt: 5, mb: [3, 5] }}>
            <Heading
              as="h1"
              sx={{ fontSize: ["2.8rem", "4.0rem", "4.8rem"], zIndex: 1, position: "relative" }}
            >
              Fixed Rates
            </Heading>
          </Box>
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
                      }}
                      key={column.Header}
                    >
                      <Text
                        sx={{
                          color: "#777E90",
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
              {table.page.map((row: any, i: number) => {
                const key = row.original.target ? `${row.original.target}-${row.original.maturity}` : i;
                table.prepareRow(row);
                return (
                  <tr {...row.getRowProps()} key={key}>
                    {row.cells.map((cell: any, i: number) => (
                      <td
                        {...cell.getCellProps()}
                        sx={{
                          p: 3,
                          px: [1, 2, 4],
                        }}
                        key={`${key}-${i}`}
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
                variant="secondary"
                sx={{ border: "none" }}
                onClick={table.previousPage}
                disabled={!table.canPreviousPage}
              >
                <Icon name="chevronLeft" size={["1.6rem", "1.2rem"]} />
              </Button>{" "}
              <Button
                variant="secondary"
                sx={{ border: "none" }}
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
                              <KeyboardKey>→</KeyboardKey>
                            </Flex>
                            <Flex sx={{ justifyContent: "space-between", alignItems: "center" }}>
                              Previous page
                              <KeyboardKey>←</KeyboardKey>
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
