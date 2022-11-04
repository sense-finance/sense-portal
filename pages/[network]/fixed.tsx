/** @jsxImportSource theme-ui */
import { useMemo, useState, useReducer } from "react";
import {
  Box,
  Text,
  Button,
  Flex,
  Link as ThemeUILink,
  Heading,
  Card,
  Divider as ThemeUIDivider,
  DividerProps,
  Switch,
  Label,
} from "theme-ui";
import Head from "next/head";
import { useTable, useSortBy, usePagination } from "react-table";
import { useHotkeys } from "react-hotkeys-hook";
import { useBreakpointIndex } from "@theme-ui/match-media";
import { Stack } from "raam";
import Skeleton from "react-loading-skeleton";
import Link from "next/link";
import BigNumber from "bignumber.js";
import { motion, AnimatePresence } from "framer-motion";

import { formatExtremeNumber, getTargetUnderlying, getTickerMetadata, sortMaturity } from "@/lib/utils";
import { useActiveSeries, useWalletBalances } from "@/lib/hooks";
import PrimaryLayout from "@/components/Layouts/Primary";
import Icon from "@/components/Icon";
import Hero from "@/components/Hero";
import Step from "@/components/Step";
import { HighlightData } from "@/components/portfolio/Shared";
import FixedDialog from "@/components/fixed/FixedDialog";
import TokenIcon from "@/components/TokenIcon";
import KeyboardKey from "@/components/KeyboardKey";
import Tooltip from "@/components/Tooltip";
import TokenSelector from "@/components/TokenSelector";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { getNetwork } from "@/lib/network";
import useAccountsStore from "@/stores/accounts";
import * as Select from "@/components/Select";
import * as Dialog from "@/components/Dialog";
import useStickyState from "@/lib/hooks/useStickyState";
import { MATURITY_FORMAT, SHOW_FIXED_STEPS_KEY } from "@/lib/constants";
import { getRatesDetailPath } from "@/lib/router";
import { SeriesWithPool, WithImpliedRate } from "@/types/models";
import useProtocolStore from "@/stores/protocol";

const DEFAULT_SORT_BY_CONFIG = [{ id: "impliedRate", desc: true }];
const PAGE_SIZE = 10;
const PENDING_ROWS = [...Array(PAGE_SIZE).keys()];

const columns = [
  {
    Header: "Principal Tokens",
    id: "target",
    accessor: "targetName",
    Cell: ({ value, row: { original } }) => {
      const verified = original.adapterMeta?.verified;
      const permissionless = useProtocolStore.getState().permissionless;

      return (
        <Flex sx={{ alignItems: "center" }}>
          {value ? (
            <>
              {permissionless && (
                <Tooltip
                  content={
                    verified
                      ? "This adapter has been verified by the Sense team."
                      : "This adapter has not been verified by the Sense team. Use with caution!"
                  }
                  side="top"
                  sx={{ py: 2, px: 3 }}
                >
                  <Icon
                    data-testid="verification-status-icon"
                    name={verified ? "circleCheck" : "warning"}
                    sx={{ color: verified ? "success" : "warning" }}
                  />
                </Tooltip>
              )}
              <TokenIcon
                token={getTargetUnderlying(value) ?? value}
                protocol={getTickerMetadata(value)?.icon}
                scale={3}
                sx={{ ml: 2, mb: 1 }}
              />{" "}
              <Box sx={{ pl: 2 }}>
                <Link href={getRatesDetailPath(value)} passHref>
                  <ThemeUILink
                    variant="links.nostyle"
                    sx={{
                      color: "primary",
                      display: "block",
                      cursor: "pointer",
                      lineHeight: 1,
                      "&:hover": {
                        color: "mutedPrimary",
                      },
                    }}
                  >
                    {value}
                  </ThemeUILink>
                </Link>
                <Text sx={{ fontSize: 1, color: "neutral", lineHeight: 1 }}>
                  {getTickerMetadata(value)?.protocol ?? null}
                </Text>
              </Box>
            </>
          ) : (
            <>
              <Skeleton width={16} height={16} circle />
              <Skeleton width={33} height={33} circle sx={{ ml: 2 }} />
              <Skeleton width={45} sx={{ ml: 3 }} />
            </>
          )}
        </Flex>
      );
    },
  },
  {
    Header: "Yield Source",
    accessor: "targetName",
    id: "source",
    disableSortBy: true,
    Cell: ({ value }) =>
      value ? <Text>{getTickerMetadata(value)?.yieldSource}</Text> : <Skeleton width={120} height={23} />,
  },
  {
    Header: "Maturity",
    accessor: "maturity",
    sortType: sortMaturity,
    Cell: ({ value }) =>
      value ? (
        <HighlightData
          body={<Text sx={{ fontWeight: "normal" }}>{value.format(MATURITY_FORMAT)}</Text>}
          info={
            <div>
              <Text
                sx={{
                  display: "inline-block",
                  mt: -1,
                  mb: 1,
                  color: "neutral",
                  fontSize: 1,
                }}
              >
                {value.fromNow()}
              </Text>
            </div>
          }
        />
      ) : (
        <Skeleton width={120} height={23} />
      ),
  },
  {
    Header: "Fixed APY",
    accessor: "impliedRate",
    sortType: sortRate,
    Cell: ({ value }: { value: BigNumber | undefined }) =>
      value ? (
        <Text sx={{ fontSize: 4 }}>{formatExtremeNumber(value)}%</Text>
      ) : (
        <Skeleton width={100} height={34} />
      ),
  },
  {
    Header: () => <div sx={{ textAlign: "center", cursor: "default" }}>Actions</div>,
    id: "actions",
    Cell: ({ row }) =>
      typeof row.original === "object" ? (
        <ActionsCell row={row} />
      ) : (
        <Flex sx={{ justifyContent: "center" }}>
          <Skeleton width={110} height={34} />
        </Flex>
      ),
  },
];

function sortRate(rowA: any, rowB: any, columnId: string | number) {
  if (!rowA.values[columnId]) return 0;
  return rowA.values[columnId].minus(rowB.values[columnId]).toNumber();
}

function ActionsCell({ row }): JSX.Element {
  const [open, setOpen] = useReducer((prevIsOpen) => !prevIsOpen, false);

  return (
    <div sx={{ width: "16rem", m: "0 auto" }}>
      <Dialog.Root
        open={open}
        onOpenChange={setOpen}
        trigger={
          <Button
            variant="primaryOutline"
            sx={{
              px: 3,
              py: 1,
              m: "0 auto",
            }}
          >
            Fix Rate
          </Button>
        }
      >
        {open && <FixedDialog series={row.original} />}
      </Dialog.Root>
    </div>
  );
}

function Divider(props: DividerProps): JSX.Element {
  return (
    <ThemeUIDivider {...props} aria-hidden="true" sx={{ borderColor: "primary", mx: 1, width: "5.1rem" }} />
  );
}

function getAPYRange(series?: WithImpliedRate[]): [BigNumber, BigNumber] {
  if (series === undefined || series.length === 0) return [new BigNumber(0), new BigNumber(0)];
  let min = series[0];
  let max = series[0];
  for (let i = 1; i < series.length; i++) {
    if (series[i].impliedRate.isLessThan(min.impliedRate)) min = series[i];
    if (series[i].impliedRate.isGreaterThan(max.impliedRate)) max = series[i];
  }

  return [min.impliedRate, max.impliedRate];
}

export default function Fixed(): JSX.Element {
  const bpi = useBreakpointIndex();
  const { series } = useActiveSeries(undefined, { withApy: true });
  const isPending = series === undefined;

  const [showSteps, setShowSteps] = useStickyState(true, SHOW_FIXED_STEPS_KEY);

  function handleStepsToggle() {
    setShowSteps(!showSteps);
  }

  const underlyings = useMemo(() => {
    const underlyings = series?.map((r) => r.underlyingName) ?? [];
    return [...new Set(underlyings)];
  }, [series]);

  const [underlyingFilter, setUnderlyingFilter] = useState("default");

  const userAddress = useAccountsStore((state) => state.currentAccount?.address);
  const { balances } = useWalletBalances(underlyings, userAddress);

  const _maturities = useMemo(() => series?.map((s) => s.maturity.format(MATURITY_FORMAT)) ?? [], [series]);

  const frequency = useMemo(
    () => _maturities.reduce((acc, e) => acc.set(e, (acc.get(e) || 0) + 1), new Map()),
    [_maturities]
  );
  const maturities = frequency.keys();
  const [maturityFilter, setMaturityFilter] = useState("default");

  const rows = useMemo(() => {
    if (isPending) return PENDING_ROWS;

    const filteredByMaturity =
      maturityFilter === "default"
        ? series
        : series.filter((s) => s.maturity.format(MATURITY_FORMAT) === maturityFilter);

    const filteredSeries =
      underlyingFilter === "default"
        ? filteredByMaturity
        : filteredByMaturity.filter((s) => s.underlyingName === underlyingFilter);

    return filteredSeries;
  }, [isPending, maturityFilter, series, underlyingFilter]);

  const isWalletConnected = !!userAddress;
  const _columns = useMemo(() => (isWalletConnected ? columns : columns.slice(0, -1)), [isWalletConnected]);

  const table = useTable(
    {
      columns: _columns,
      data: rows,
      initialState: {
        pageSize: PAGE_SIZE,
        sortBy: DEFAULT_SORT_BY_CONFIG,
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

  const [minAPY, maxAPY] = useMemo(
    () => getAPYRange(isPending ? [] : (rows as (SeriesWithPool & WithImpliedRate)[])),
    [isPending, rows]
  );

  return (
    <ErrorBoundary>
      <PrimaryLayout showFooter={false} showHeader={false}>
        <Head>
          <title>Fixed Rates</title>
        </Head>
        <Hero rotation={180} />

        <Flex sx={{ mb: 8, pt: 5, zIndex: 1, justifyContent: "center" }}>
          <Card variant="cards.page">
            <Flex sx={{ justifyContent: "space-between", alignItems: "center" }}>
              <Box sx={{ width: "100%", pt: 3 }}>
                <Heading
                  as="h1"
                  sx={{
                    fontSize: ["2.8rem", "4.0rem", "4.8rem"],
                    fontWeight: "body",
                    lineHeight: 1,
                  }}
                >
                  Fixed Rates
                </Heading>
                <Text
                  as="h2"
                  sx={{
                    pt: 3,
                    fontSize: 2,
                    fontFamily: "heading",
                    color: "highlightNeutral",
                    fontWeight: "body",
                  }}
                >
                  Buy and hold Principal Tokens until maturity to earn a fixed APY on an underlying asset
                </Text>
              </Box>

              <Flex sx={{ alignItems: "center" }}>
                <div>
                  <Switch id="show-steps" variant="small" checked={showSteps} onChange={handleStepsToggle} />
                </div>
                <Label htmlFor="show-steps" sx={{ fontSize: 1 }}>
                  Steps
                </Label>
              </Flex>
            </Flex>
            <AnimatePresence>
              {showSteps && (
                <motion.div
                  key="steps"
                  initial={{ opacity: 0, height: 0, marginTop: 0 }}
                  animate={{ opacity: 1, height: "auto", marginTop: 64 }}
                  exit={{ opacity: 0, height: 0, marginTop: 0 }}
                  transition={{ type: "tween", ease: "easeOut" }}
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <Step number="1">Filter the table by maturity and underlying token.</Step>
                  <Divider />
                  <Step number="2">
                    Click &quot;Fix Rate&quot; to buy Principal Tokens and earn a fixed APY in the underlying
                    token.
                  </Step>
                  <Divider />
                  <Step number="3">
                    Wait for maturity or sell your Principal Tokens early. See your Principal Tokens in your{" "}
                    <Link href={`/${getNetwork()}/`}>
                      <a
                        sx={{
                          color: "primary",
                          "&:hover": {
                            color: "mutedPrimary",
                            cursor: "pointer",
                          },
                        }}
                      >
                        Portfolio
                      </a>
                    </Link>
                    .
                  </Step>
                  <Divider />
                  <Step number="4">
                    Return to your{" "}
                    <Link href={`/${getNetwork()}/`}>
                      <a
                        sx={{
                          color: "primary",
                          "&:hover": {
                            color: "mutedPrimary",
                            cursor: "pointer",
                          },
                        }}
                      >
                        Portfolio
                      </a>
                    </Link>{" "}
                    to redeem your Principal Tokens for your principal and yield.
                  </Step>
                </motion.div>
              )}
            </AnimatePresence>
            <Flex
              sx={{
                flexDirection: ["column", "row"],
                alignItems: "center",
                width: "auto",
                mt: [3, 7],
                mx: [4, 0],
              }}
            >
              <Select.Root
                label="Maturity"
                value={maturityFilter}
                onValueChange={setMaturityFilter}
                trigger={
                  <Tooltip
                    open={isPending ? false : undefined}
                    side="top"
                    content={`APY: ${formatExtremeNumber(minAPY)}% - ${formatExtremeNumber(maxAPY)}%`}
                    sx={{
                      p: 2,
                      color: "neutral",
                    }}
                  >
                    <Select.Trigger disabled={isPending} sx={{ variant: "forms.select.filter", px: 2 }}>
                      {maturityFilter === "default" ? (
                        <Text sx={{ all: "inherit", color: "highlightNeutral", opacity: "0.75" }}>
                          Select
                        </Text>
                      ) : (
                        maturityFilter
                      )}
                    </Select.Trigger>
                  </Tooltip>
                }
              >
                <Select.Content>
                  <Select.Viewport>
                    {maturities ? (
                      <>
                        <Select.Item value="default">Select</Select.Item>
                        {Array.from(maturities).map((maturity, idx: number) => (
                          <Select.Item value={maturity} key={`${maturity}-${idx}`} sx={{ color: "text" }}>
                            {`${maturity} (${frequency.get(maturity)})`}
                          </Select.Item>
                        ))}
                      </>
                    ) : (
                      <Skeleton width={80} />
                    )}
                  </Select.Viewport>
                </Select.Content>
              </Select.Root>

              {underlyings ? (
                <TokenSelector
                  label="Underlying"
                  hasDefault
                  hideIcon
                  disabled={isPending}
                  value={underlyingFilter}
                  onChange={setUnderlyingFilter}
                  tokens={underlyings.map((t) => ({
                    name: t,
                    value: t,
                    balance: balances && balances[t].balance,
                  }))}
                />
              ) : (
                <Skeleton />
              )}
            </Flex>
            <ErrorBoundary>
              <table
                {...table.getTableProps()}
                sx={{ width: "100%", borderSpacing: 0, borderCollapse: "separate", mt: 3 }}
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
                            pointerEvents: isPending ? "none" : "auto",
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
                          transition: "background 0.15s ease",
                          "&:hover": { bg: "muted" },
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
                              py: [3, 3, 3, 4],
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
            </ErrorBoundary>
            {rows.length === 0 && (
              <Box sx={{ p: 4, textAlign: "center", color: "highlightNeutral" }}>
                There are no active series
              </Box>
            )}
            <Flex sx={{ mx: 3, mt: 4, justifyContent: ["center", "flex-end"] }}>
              <Box>
                <Button
                  variant="secondary"
                  sx={{ border: "none", transition: "none" }}
                  onClick={table.previousPage}
                  disabled={!table.canPreviousPage}
                >
                  <Icon name="chevronLeft" size={["1.6rem", "1.2rem"]} />
                </Button>{" "}
                <Button
                  variant="secondary"
                  sx={{ border: "none", transition: "none" }}
                  onClick={table.nextPage}
                  disabled={!table.canNextPage}
                >
                  <Icon name="chevronRight" size={["1.6rem", "1.2rem"]} />
                </Button>{" "}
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
                          <Icon name="info" sx={{ color: "text", opacity: 0.75 }} />
                        </Flex>
                      </Tooltip>
                    </Flex>
                  ) : null}
                </Flex>
              </Box>
            </Flex>
          </Card>
        </Flex>
      </PrimaryLayout>
    </ErrorBoundary>
  );
}
