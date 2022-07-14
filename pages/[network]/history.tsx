/** @jsxImportSource theme-ui */
import { useMemo } from "react";
import { Box, Text, Button, Flex, Heading, Spinner, useThemeUI } from "theme-ui";
import Head from "next/head";
import { useTable, useSortBy, usePagination } from "react-table";
import { useHotkeys } from "react-hotkeys-hook";
import { useBreakpointIndex } from "@theme-ui/match-media";
import { Stack } from "raam";
import { useRouter } from "next/router";
import Skeleton from "react-loading-skeleton";

import {
  bigNumberKFormat,
  getEtherscanLink,
  getTargetUnderlying,
  getTickerMetadata,
  timeTil,
} from "@/lib/utils";
import PrimaryLayout from "@/components/Layouts/Primary";
import Icon from "@/components/Icon";
import TokenIcon from "@/components/TokenIcon";
import KeyboardKey from "@/components/KeyboardKey";
import Tooltip from "@/components/Tooltip";
import { getNetwork } from "@/lib/network";
import useAccountsStore from "@/stores/accounts";
import useSWR from "swr";
import { chainApi } from "@/lib/api";
import { dayjs } from "@/lib/dayjs";
import { FullValueTooltip } from "@/components/portfolio/Shared";
import { MATURITY_FORMAT } from "@/lib/constants";
import ExternalLink from "@/components/ExternalLink";

const PAGE_SIZE = 10;

function sortToken(rowA: any, rowB: any, columnId: string | number) {
  if (!rowA.values[columnId]) return 0;
  return rowA.values[columnId].amount.minus(rowB.values[columnId].amount).toNumber();
}

const columns = [
  {
    Header: "Action",
    accessor: "action",
    id: "action",
    Cell: ({ value }) =>
      value ? <Text sx={{ fontWeight: "bold" }}>{value}</Text> : <Skeleton width={120} height={23} />,
  },
  {
    Header: "Maturity",
    accessor: "maturity",
    id: "maturity",
    Cell: ({ value }) =>
      value ? (
        <Text sx={{ fontWeight: "bold" }}>{value.format(MATURITY_FORMAT)}</Text>
      ) : (
        <Skeleton width={120} height={23} />
      ),
  },
  {
    Header: "Token In",
    id: "token-in",
    accessor: "tokenIn",
    sortType: sortToken,
    Cell: ({ value, row }) => (
      <Flex sx={{ alignItems: "center" }}>
        {value ? (
          <>
            <TokenIcon
              token={getTargetUnderlying(row.original.targetName) || row.original.underlyingName}
              protocol={
                value.kind === "target" ? getTickerMetadata(row.original.targetName)?.icon : undefined
              }
              assetType={value.kind}
              scale={3}
              sx={{ mb: 1, ml: 1 }}
            />{" "}
            <Box sx={{ pl: 2, fontWeight: "bold" }}>
              <FullValueTooltip value={value.amount}>{bigNumberKFormat(value.amount)}</FullValueTooltip>
            </Box>
          </>
        ) : (
          <>
            <Skeleton width={33} height={33} circle />
            <Skeleton width={45} sx={{ ml: 3 }} />
          </>
        )}
      </Flex>
    ),
  },
  {
    Header: "Token Out",
    id: "token-out",
    accessor: "tokenOut",
    sortType: sortToken,
    Cell: ({ value, row }) => (
      <Flex sx={{ alignItems: "center" }}>
        {value ? (
          <>
            <TokenIcon
              token={getTargetUnderlying(row.original.targetName) || row.original.underlyingName}
              protocol={
                value.kind === "target" ? getTickerMetadata(row.original.targetName)?.icon : undefined
              }
              assetType={value.kind}
              scale={3}
              sx={{ mb: 1, ml: 1 }}
            />{" "}
            <Box sx={{ pl: 2, fontWeight: "bold" }}>
              <FullValueTooltip value={value.amount}>{bigNumberKFormat(value.amount)}</FullValueTooltip>
            </Box>
          </>
        ) : (
          <>
            <Skeleton width={33} height={33} circle />
            <Skeleton width={45} sx={{ ml: 3 }} />
          </>
        )}
      </Flex>
    ),
  },
  {
    Header: "Time",
    accessor: "timestamp",
    id: "time",
    Cell: ({ value }) =>
      value ? (
        <Text sx={{ fontWeight: "bold", textTransform: "lowercase" }}>{timeTil(value, dayjs())}</Text>
      ) : (
        <Skeleton width={120} height={23} />
      ),
  },
  {
    Header: "Etherscan",
    accessor: "hash",
    id: "etherscan",
    Cell: ({ value }) =>
      value ? (
        <ExternalLink
          sx={{ variant: "links.primary", color: "primary", fontSize: 1 }}
          href={getEtherscanLink(getNetwork(), value, "transaction")}
        >
          Etherscan
        </ExternalLink>
      ) : (
        <Skeleton width={120} height={23} />
      ),
  },
];

export default function History(): JSX.Element {
  const bpi = useBreakpointIndex();
  const { theme } = useThemeUI();
  const { currentAccount } = useAccountsStore();
  const { data: swaps } = useSWR(
    currentAccount ? `${currentAccount.address}/history/swaps` : null,
    async () => {
      if (!currentAccount) return;
      return chainApi.getSwapHistory(currentAccount.address);
    }
  );

  const rows = useMemo(() => {
    if (swaps === undefined) return [...Array(PAGE_SIZE).keys()];
    return swaps;
  }, [swaps]);

  const _columns = useMemo(() => columns, []);

  const table = useTable(
    {
      columns: _columns,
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

  const router = useRouter();
  if (!router.isReady) {
    return (
      <Flex sx={{ justifyContent: "center", alignItems: "center", height: "100vh" }}>
        <Spinner
          size={80}
          sx={{
            alignSelf: "center",
            mr: 2,
          }}
        />
      </Flex>
    );
  }

  return (
    <PrimaryLayout
      showFooter={false}
      showHeader={false}
      pageBackground={theme?.rawColors?.gradientBackground as string | undefined}
    >
      <Head>
        <title>Transaction History</title>
      </Head>
      <div sx={{ maxWidth: "118.5rem", m: "0 auto" }}>
        <Heading sx={{ fontSize: 5, fontWeight: "light" }}>Transaction History</Heading>
        {currentAccount ? (
          <>
            <table
              {...table.getTableProps()}
              sx={{ width: "100%", borderSpacing: "0 1.6rem", borderCollapse: "separate", mt: 3 }}
            >
              <thead>
                {table.headerGroups.map((headerGroup: any, i: number) => (
                  <tr {...headerGroup.getHeaderGroupProps()} key={i}>
                    {headerGroup.headers.map((column: any) => (
                      <th
                        {...column.getHeaderProps(column.getSortByToggleProps())}
                        key={column.Header}
                        sx={{
                          py: 2,
                          textAlign: "left",
                        }}
                      >
                        <Text
                          sx={{
                            color: "neutral",
                            letterSpacing: "0.075rem",
                            textTransform: "uppercase",
                            fontWeight: "body",
                            fontSize: 0,
                            cursor: column.disableSortBy ? "default" : "pointer",
                          }}
                        >
                          {column.render("Header")}
                          {column.isSorted ? (
                            <span sx={{ alignItems: "center", ml: 2 }}>
                              <Icon
                                name={column.isSortedDesc ? "chevronDown" : "chevronUp"}
                                size={"1.2rem"}
                              />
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
                        bg: "muted",
                        "&:hover": { boxShadow: "tableRow" },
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
                      {row.cells.map((cell: any, cidx: number) => (
                        <td
                          {...cell.getCellProps()}
                          sx={{
                            py: 3,
                            my: 2,
                            px: cidx === 0 ? [3, 3, 3, 4] : 0,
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
            <Flex sx={{ mx: 3, mt: 4, justifyContent: ["center", "flex-end"] }}>
              <Box>
                <Button
                  variant="secondary"
                  sx={{ border: "none", transition: "none", mr: 1 }}
                  onClick={table.previousPage}
                  disabled={!table.canPreviousPage}
                >
                  <Icon name="chevronLeft" size={["1.6rem", "1.2rem"]} />
                </Button>
                <Button
                  variant="secondary"
                  sx={{ border: "none", transition: "none" }}
                  onClick={table.nextPage}
                  disabled={!table.canNextPage}
                >
                  <Icon name="chevronRight" size={["1.6rem", "1.2rem"]} />
                </Button>
                <Flex
                  sx={{
                    display: "inline-flex",
                    alignItems: "center",
                    color: "text",
                    fontSize: ["1.8rem", 2],
                  }}
                >
                  <span sx={{ pl: 2 }}>
                    Page <strong>{table.state.pageIndex + 1} </strong>of{" "}
                    <strong>{Math.max(table.pageCount, 1)}</strong>{" "}
                  </span>
                  {bpi > 0 ? (
                    <Flex sx={{ ml: 2 }}>
                      <Tooltip
                        sx={{ width: "18rem" }}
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
                        <Flex sx={{ alignItems: "center" }}>
                          <Icon name="info" sx={{ mb: 1, color: "text", opacity: 0.75 }} />
                        </Flex>
                      </Tooltip>
                    </Flex>
                  ) : null}
                </Flex>
              </Box>
            </Flex>
          </>
        ) : (
          <Flex sx={{ m: 5, justifyContent: "center", px: [2, 4, 7] }}>
            Connect your wallet to get started
          </Flex>
        )}
      </div>
    </PrimaryLayout>
  );
}
