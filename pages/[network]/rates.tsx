/** @jsxImportSource theme-ui */
import { useMemo, useState } from "react";
import { Box, Text, Button, Flex, Heading, Card, Switch, Label, useThemeUI } from "theme-ui";
import { GetStaticPathsResult, GetStaticPropsResult, InferGetStaticPropsType } from "next";
import Link from "next/link";
import Head from "next/head";
import dayjs from "dayjs";
import { useTable, useSortBy, usePagination } from "react-table";
import round from "lodash/round";
import { Area } from "@visx/shape";
import { curveMonotoneX } from "@visx/curve";
import { max, extent, min } from "d3-array";
import { scaleTime, scaleLinear } from "@visx/scale";
import Skeleton from "react-loading-skeleton";
import { useBreakpointIndex } from "@theme-ui/match-media";
import { Stack } from "raam";
import BigNumber from "bignumber.js";
import { Link as ThemeUILink } from "theme-ui";

import cache from "@/lib/api/cache";
import PrimaryLayout from "@/components/Layouts/Primary";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { getNetwork } from "@/lib/network";
import Icon from "@/components/Icon";
import { getSymbolOverview } from "@/lib/db";
import { doNothing, getTickerMetadata, tickerToTarget } from "@/lib/utils";
import useUiStore from "@/stores/ui";
import Tooltip from "@/components/Tooltip";
import KeyboardKey from "@/components/KeyboardKey";
import { SupportedNetworks } from "@/lib/constants";
import { useWalletBalances, useSenseSupported } from "@/lib/hooks";
import useAccountsStore from "@/stores/accounts";
import GMTelescope from "@/components/rates/GMTelescope";
import * as Select from "@/components/Select";
import * as Menu from "@radix-ui/react-dropdown-menu";
import Hero from "@/components/Hero";
import { getRatesDetailPath } from "@/lib/router";
import * as Dialog from "@/components/Dialog";
import MintDialog from "@/components/MintDialog";

const DEFAULT_SORT_BY_CONFIG = [{ id: "current", desc: true }];
const PAGE_SIZE = 10;
const PENDING_ROWS = [...Array(PAGE_SIZE).keys()];

type Row = {
  symbol: string;
  balance?: string;
  current: number;
  avg7D: number;
  avg30D: number;
  rawDaily: [string, number][];
  extraYield: boolean;
  protocol: string;
  underlying: string;
};

function getRow(
  entry: [string, any],
  supportedTargets?: Set<string>,
  balances?: { [token: string]: { balance: BigNumber; decimals: number } }
): Row {
  const [symbol, data] = entry;
  const daily = data.daily || [];

  const last7 = daily.slice(-7);
  const avg7D = round(
    last7.reduce((acc: number, [, value]) => value + acc, 0) / Math.min(7, last7.length || 1),
    2
  );

  const last30 = daily.slice(-30);
  const avg30D = round(
    last30.reduce((acc: number, [, value]) => value + acc, 0) / Math.min(30, last30.length || 1),
    2
  );

  const balance = balances?.[symbol]?.balance.toFormat(4) ?? "0.0000";

  return {
    symbol,
    balance,
    current: round(data.latest, 2),
    avg7D,
    avg30D,
    rawDaily: daily,
    extraYield: (supportedTargets && supportedTargets.has(symbol)) ?? false,
    protocol: data.protocol,
    underlying: data.underlying,
  };
}

function SymbolCell({ value }): JSX.Element {
  const title = getTickerMetadata(value)?.title;

  return title ? (
    <Flex sx={{ position: "relative", cursor: "pointer" }} key={value}>
      <Text sx={{ fontWeight: "bold", position: "relative", whiteSpace: "nowrap" }}>{value}</Text>
      <Text sx={{ fontSize: 0, position: "absolute", top: "2.2rem", whiteSpace: "nowrap", color: "neutral" }}>
        {title}
      </Text>
    </Flex>
  ) : (
    <Text sx={{ fontWeight: "bold", cursor: "pointer" }}>{value}</Text>
  );
}

function PercentageCell({ value }): JSX.Element {
  return <Text>{value}%</Text>;
}

function SuspenseCell({ value }): JSX.Element {
  return value ? <Text>{value}</Text> : <Skeleton width={35} />;
}

function HistoricalGraphCell({ value }): JSX.Element | null {
  const bpi = useBreakpointIndex();
  const { theme } = useThemeUI();
  const medScreen = bpi == 2;
  const smallScreen = bpi <= 1;

  if (!value) return null;

  const rawDaily: [string, number][] = value.map(([date, value]) => [date, round(value, 3)]);
  const width = smallScreen ? 60 : medScreen ? 100 : 136;
  const height = 40;
  const margin = { top: 5, right: 5, bottom: 5, left: 5 };

  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

  if (rawDaily.length < 2) return <></>;
  const color = rawDaily[rawDaily.length - 1][1] < rawDaily[0][1] ? "red" : "green";
  const dateScale = scaleTime({
    range: [margin.left, innerWidth + margin.left],
    domain: extent(rawDaily, (d: any) => new Date(d[0])) as [Date, Date],
  });

  const rateScale = scaleLinear({
    range: [innerHeight + margin.top, margin.top],
    domain: [min(rawDaily, (d: any) => d[1]), max(rawDaily, (d: any) => d[1])],
    nice: true,
  });

  const colors = {
    green: theme?.rawColors?.success as string | undefined,
    red: theme?.rawColors?.warning as string | undefined,
  };

  return (
    <svg width={width} height={40}>
      <Area
        data={rawDaily}
        x={(d) => dateScale(new Date(d[0]))}
        y={(d) => rateScale(d[1])}
        strokeWidth={2}
        stroke={colors[color]}
        curve={curveMonotoneX}
      />
    </svg>
  );
}

function ExtraYieldCell({ symbol }): JSX.Element {
  const [open, setOpen] = useState(false);
  return (
    <Menu.Root>
      <Menu.Trigger
        sx={{
          variant: "buttons.primaryOutline",
          m: "0 auto",
          p: 2,
          fontSize: 2,
        }}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        <Icon name="threeDots" size="1.4rem" />
      </Menu.Trigger>
      <Menu.Content
        sx={{ variant: "popover.primary", minWidth: "23rem" }}
        onClick={(e) => {
          e.stopPropagation();
        }}
      >
        <Menu.Item tabIndex={0} onSelect={doNothing} sx={{ variant: "popover.item.primary" }}>
          <Link href={getRatesDetailPath(symbol, { action: "short" })}>
            <Flex sx={{ alignItems: "center", justifyContent: "space-between" }}>
              Earn fixed/Go Short
              <Icon size="0.8rem" name="chevronRight" />
            </Flex>
          </Link>
        </Menu.Item>
        <Menu.Item tabIndex={0} onSelect={doNothing} sx={{ variant: "popover.item.primary" }}>
          <Link href={getRatesDetailPath(symbol, { action: "long" })}>
            <Flex sx={{ alignItems: "center", justifyContent: "space-between" }}>
              Go Long
              <Icon size="0.8rem" name="chevronRight" />
            </Flex>
          </Link>
        </Menu.Item>
        {process.env.NEXT_PUBLIC_FEAT_MINT && (
          <Menu.Item
            onSelect={() => {
              setOpen(true);
            }}
            sx={{ variant: "popover.item.primary" }}
          >
            <Flex sx={{ alignItems: "center", justifyContent: "space-between" }}>
              Mint PTs & YTs
              <Icon size="0.8rem" name="chevronRight" />
            </Flex>
          </Menu.Item>
        )}
      </Menu.Content>

      <Dialog.Root open={open} onOpenChange={setOpen}>
        {open && <MintDialog ticker={symbol} />}
      </Dialog.Root>
    </Menu.Root>
  );
}

function uiStoreSelector(state: {
  ratesTableFilters: any;
  setRatesTableFilter: any;
  setSenseOnly: any;
  setInWalletOnly: any;
}) {
  return [state.ratesTableFilters, state.setRatesTableFilter, state.setSenseOnly, state.setInWalletOnly];
}

export default function Rates({ overview }: InferGetStaticPropsType<typeof getStaticProps>): JSX.Element {
  const [ratesTableFilters, setRatesTableFilter, setSenseOnly, setInWalletOnly] = useUiStore(uiStoreSelector);

  const bpi = useBreakpointIndex();
  const { supportedTargets } = useSenseSupported();
  const userAddress = useAccountsStore((state) => state.currentAccount?.address);
  const tokens = useMemo(() => Object.keys(overview), [overview]);
  const { balances } = useWalletBalances(tokens, userAddress);

  const rows = useMemo(() => {
    if (overview === undefined) return [];

    const { protocol, underlying, senseOnly, inWalletOnly } = ratesTableFilters;
    const filter = (data: any) =>
      (protocol === "default" || data.protocol === protocol) &&
      (underlying === "default" || data.underlying === underlying) &&
      (!senseOnly || supportedTargets?.has(tickerToTarget(data.symbol))) &&
      (!inWalletOnly || !balances?.[data.symbol]?.balance.eq(0));

    return Object.entries(overview)
      .map((entry) => getRow(entry, supportedTargets, balances))
      .filter(filter);
  }, [
    overview,
    ratesTableFilters,
    supportedTargets,
    // FIXME: We should find a way to memoize the balances. If we remove the JSON.stringify,
    // then we break pagination.
    JSON.stringify(balances),
  ]);

  const columns = useMemo(() => {
    const bigScreen = bpi >= 3;

    const unfiltered = [
      {
        Header: "Symbol",
        accessor: "symbol",
        Cell: SymbolCell,
      },
      {
        Header: "Balance",
        accessor: "balance",
        Cell: SuspenseCell,
      },
      {
        Header: "APY",
        accessor: "current",
        Cell: PercentageCell,
      },
      {
        Header: "7d APY",
        accessor: "avg7D",
        Cell: PercentageCell,
      },
      {
        Header: "30d APY",
        accessor: "avg30D",
        Cell: PercentageCell,
      },
      {
        Header: "Last 30 Days",
        accessor: "rawDaily",
        disableSortBy: true,
        Cell: HistoricalGraphCell,
      },
      {
        Header: "Extra Yield",
        accessor: "extraYield",
        disableSortBy: true,
        Cell: ({ row }) =>
          supportedTargets && supportedTargets.has(tickerToTarget(row.values.symbol)) ? (
            <ExtraYieldCell symbol={row.values.symbol} />
          ) : null,
      },
    ];

    const bigScreenColumns = bigScreen
      ? unfiltered
      : unfiltered.filter((column) => column.Header !== "30d APY");

    return userAddress ? bigScreenColumns : bigScreenColumns.filter((column) => column.Header !== "Balance");
  }, [bpi, userAddress, supportedTargets]);

  const table = useTable(
    {
      columns,
      data: rows,
      initialState: {
        pageSize: PAGE_SIZE,
        sortBy: DEFAULT_SORT_BY_CONFIG,
      },
    },
    useSortBy,
    usePagination
  );

  const protocols = useMemo(
    () => (overview ? [...new Set(Object.values(overview).map((d: any) => d.protocol))].sort() : undefined),
    [overview]
  );

  const underlyings = useMemo<string[] | undefined>(
    () => (overview ? [...new Set(Object.values(overview).map((d: any) => d.underlying))].sort() : undefined),
    [overview]
  );
  const { balances: underlyingBalances } = useWalletBalances(underlyings ?? [], userAddress);

  const isPending = overview === undefined || supportedTargets === undefined || balances === undefined;

  return (
    <ErrorBoundary>
      <PrimaryLayout showFooter={false} showHeader={false}>
        <Head>
          <title>Trade DeFi Yields</title>
        </Head>
        <Hero />

        <Flex sx={{ mb: 8, pt: 5, zIndex: 1, justifyContent: "center" }}>
          <Card
            variant="cards.page"
            sx={{
              position: "relative",
            }}
          >
            <Box sx={{ width: "100%", pt: 3 }}>
              <Heading
                as="h1"
                sx={{
                  fontSize: ["2.8rem", "4.0rem", "4.8rem"],
                  fontWeight: "body",
                  lineHeight: 1,
                }}
              >
                Trade DeFi Yields
              </Heading>
              <Text
                as="h2"
                sx={{
                  pt: 3,
                  fontSize: 2,
                  fontFamily: "heading",
                  color: "highlightGray",
                  fontWeight: "body",
                }}
              >
                Take capital efficient long/short bets on future yields. <br />
                Buy YTs to go long, and PTs to go short. <br />
                Exit anytime.
              </Text>
              <ThemeUILink
                href="https://docs.sense.finance/docs/use-cases/#trading-future-yields"
                target="_blank"
                rel="noreferrer"
                sx={{
                  variant: "links.nostyle",
                  color: "primary",
                  display: "inline-block",
                  fontSize: 1,
                  "&:hover": {
                    color: "mutedPrimary",
                  },
                }}
              >
                Learn More.
              </ThemeUILink>
            </Box>
            <Flex
              sx={{
                flexDirection: ["column", "row"],
                alignItems: "center",
                width: "auto",
                mt: [3, 5],
                mx: [4, 0],
              }}
            >
              <Select.Root
                label="Protocol"
                value={ratesTableFilters.protocol}
                onValueChange={(value) => setRatesTableFilter("protocol", value)}
                trigger={
                  <Select.Trigger disabled={isPending} sx={{ variant: "forms.select.filter", px: 2 }}>
                    {ratesTableFilters.protocol === "default" ? (
                      <Text sx={{ all: "inherit", color: "highlightNeutral", opacity: "0.75" }}>Select</Text>
                    ) : (
                      ratesTableFilters.protocol
                    )}
                  </Select.Trigger>
                }
              >
                <Select.Content>
                  <Select.Viewport>
                    {protocols ? (
                      <>
                        <Select.Item value="default">Select</Select.Item>
                        {protocols.map((protocol) => (
                          <Select.Item value={protocol} key={protocol} sx={{ pr: 3 }}>
                            {protocol}
                          </Select.Item>
                        ))}
                      </>
                    ) : (
                      <Skeleton width={80} />
                    )}
                  </Select.Viewport>
                </Select.Content>
              </Select.Root>

              <Select.Root
                label="Underlying"
                value={ratesTableFilters.underlying}
                onValueChange={(value: string) => setRatesTableFilter("underlying", value)}
                trigger={
                  <Select.Trigger disabled={isPending} sx={{ variant: "forms.select.filter", px: 2 }}>
                    {ratesTableFilters.underlying === "default" ? (
                      <Text sx={{ all: "inherit", color: "highlightNeutral", opacity: "0.75" }}>Select</Text>
                    ) : (
                      ratesTableFilters.underlying
                    )}
                  </Select.Trigger>
                }
              >
                <Select.Content>
                  <Select.Viewport sx={{ width: "fit-content" }}>
                    {underlyings ? (
                      <>
                        <Select.Item value="default">Select</Select.Item>
                        {underlyings.map((underlying) => (
                          <Select.Item value={underlying} key={underlying}>
                            <Flex sx={{ flex: 1, alignItems: "center", justifyContent: "space-between" }}>
                              <Text sx={{ display: "inline-block", fontSize: 2, fontWeight: "body" }}>
                                {underlying}
                              </Text>
                              <Text sx={{ pl: 3, pr: 2, display: "inline-block" }}>
                                {underlyingBalances !== undefined ? (
                                  underlyingBalances[underlying]?.balance.toFormat(2) ?? "0.00"
                                ) : (
                                  <Skeleton />
                                )}
                              </Text>
                            </Flex>
                          </Select.Item>
                        ))}
                      </>
                    ) : (
                      <Skeleton width={80} />
                    )}
                  </Select.Viewport>
                </Select.Content>
              </Select.Root>

              <Flex sx={{ alignItems: "center", justifyContent: "center", ml: 3 }}>
                <Label htmlFor="sense-supported" sx={{ fontSize: 2, flex: 1, mr: 2 }}>
                  Sense-supported
                </Label>
                <div>
                  <Switch
                    id="sense-supported"
                    disabled={!supportedTargets}
                    checked={ratesTableFilters.senseOnly}
                    onChange={(e) => {
                      setSenseOnly(e.target.checked);
                    }}
                  />
                </div>
              </Flex>

              {userAddress && (
                <Flex sx={{ alignItems: "center", justifyContent: "center", ml: 3 }}>
                  <Label htmlFor="in-wallet" sx={{ fontSize: 2, flex: 1, mr: 2 }}>
                    In-wallet
                  </Label>
                  <div>
                    <Switch
                      id="in-wallet"
                      disabled={!balances}
                      checked={ratesTableFilters.inWalletOnly}
                      onChange={(e) => {
                        setInWalletOnly(e.target.checked);
                      }}
                    />
                  </div>
                </Flex>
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
                      {headerGroup.headers.map((column: any, j: number) => (
                        <th
                          {...column.getHeaderProps(column.getSortByToggleProps())}
                          sx={{
                            py: 2,
                            textAlign: j === 6 ? "center" : "left",
                          }}
                          key={`${i}${j}`}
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
                  {table.page.map((row: any) => {
                    table.prepareRow(row);

                    return (
                      <Link href={`/${getNetwork()}/rates/${row.values.symbol}`} key={row.values.symbol}>
                        <tr
                          {...row.getRowProps()}
                          title={`${row.values.symbol} details page`}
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
                          {row.cells.map((cell: any, cidx: number) => (
                            <td
                              {...cell.getCellProps()}
                              key={cidx}
                              sx={{
                                py: 3,
                                px: cidx === 0 ? [3, 3, 3, 4] : 0,
                                overflow: "hidden",
                                width:
                                  cidx === row.cells.length - 2
                                    ? "1%"
                                    : cidx === row.cells.length - 1
                                    ? "10rem"
                                    : null, // don't stretch the second last cell (the graph) of each row
                                transition: "opacity 0.2s ease",
                                opacity: cell.column.id === "extraYield" && !supportedTargets ? 0 : 1,
                              }}
                            >
                              {cell.render("Cell")}
                            </td>
                          ))}
                        </tr>
                      </Link>
                    );
                  })}
                </tbody>
              </table>
            </ErrorBoundary>

            {bpi > 0 ? (
              <Flex sx={{ position: "absolute", bottom: 4, left: [3, 3, 3, 4] }}>
                <GMTelescope />
              </Flex>
            ) : null}

            <Flex sx={{ mx: 3, mt: 4, justifyContent: ["center", "flex-end"] }}>
              <Box>
                <Button
                  variant="secondary"
                  sx={{ border: "none" }}
                  onClick={() => table.previousPage()}
                  disabled={!table.canPreviousPage}
                >
                  <Icon name="chevronLeft" size={["1.6rem", "1.2rem"]} />
                </Button>{" "}
                <Button
                  variant="secondary"
                  sx={{ border: "none" }}
                  onClick={() => table.nextPage()}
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
                        sx={{
                          width: "18rem",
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
export async function getStaticProps(): Promise<GetStaticPropsResult<any>> {
  const now = dayjs();
  const overview = await cache("overview", getSymbolOverview, now.endOf("hour").diff(now, "seconds"));

  if (!overview) {
    return {
      notFound: true,
    };
  }

  return {
    props: {
      overview,
    },
    revalidate: 60,
  };
}

export async function getStaticPaths(): Promise<GetStaticPathsResult<any>> {
  return { paths: [{ params: { network: SupportedNetworks.ETH_MAINNET } }], fallback: "blocking" };
}
