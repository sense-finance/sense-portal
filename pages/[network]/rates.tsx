/** @jsxImportSource theme-ui */
import { useMemo } from "react";
import { Box, Text, Button, Flex, Heading, Card, Grid, Switch, Label, IconButton } from "theme-ui";
import { GetStaticPathsResult, GetStaticPropsResult, InferGetStaticPropsType } from "next";
import { Menu, MenuItems, MenuButton, MenuItem, MenuPopover } from "@reach/menu-button";
import Link from "next/link";
import Head from "next/head";
import dayjs from "dayjs";
import { useTable, useSortBy, usePagination } from "react-table";
import round from "lodash/round";
import { Area } from "@visx/shape";
import { curveMonotoneX } from "@visx/curve";
import { max, extent, min } from "d3-array";
import { scaleTime, scaleLinear } from "@visx/scale";
import { useHotkeys } from "react-hotkeys-hook";
import Skeleton from "react-loading-skeleton";
import { useBreakpointIndex } from "@theme-ui/match-media";
import Image from "next/image";
import { Stack } from "raam";
import useSWR from "swr";
import BigNumber from "bignumber.js";

import cache from "@/lib/api/cache";
import { fadeIn } from "@/lib/animation/keyframes";
import PrimaryLayout from "@/components/Layouts/Primary";
import { getNetwork } from "@/lib/network";
import Icon from "@/components/Icon";
import { getSymbolOverview } from "@/lib/api/db";
import { chainApi } from "@/lib/api";
import { getTickerMetadata, doNothing } from "@/lib/utils";
import useUiStore from "@/stores/ui";
import TokenIcon from "@/components/TokenIcon";
import Tooltip from "@/components/Tooltip";
import KeyboardKey from "@/components/KeyboardKey";
import { SupportedNetworks } from "@/lib/constants";
import { useWalletBalances } from "@/lib/hooks";
import useAccountsStore from "@/stores/accounts";
import GMTelescope from "@/components/rates/GMTelescope";
import * as Dropdown from "@/components/Dropdown";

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
  balances?: { [token: string]: BigNumber }
): Row {
  const [symbol, data] = entry;
  const daily = data.daily || [];

  const last7 = daily.slice(-7);
  const avg7D = round(last7.reduce((acc: number, [, value]) => value + acc, 0) / 7, 2);

  const last30 = daily.slice(-30);
  const avg30D = round(
    last30.reduce((acc: number, [, value]) => value + acc, 0) / Math.min(30, daily.length),
    2
  );

  const balance = !balances ? undefined : balances[symbol] ? balances[symbol].toFixed(2) : "0.00";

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
      <Text sx={{ fontSize: 0, position: "absolute", top: "2.2rem", whiteSpace: "nowrap" }}>{title}</Text>
    </Flex>
  ) : (
    <Text sx={{ fontWeight: "bold", cursor: "pointer" }}>{value}</Text>
  );
}

function PercentageCell({ value }): JSX.Element {
  return <Text>{value}%</Text>;
}

function SuspenseCell({ value }): JSX.Element {
  return value ? <Text>{value}</Text> : <Skeleton />;
}

function HistoricalGraphCell({ value }): JSX.Element | null {
  const bpi = useBreakpointIndex();
  const medScreen = bpi == 2;
  const smallScreen = bpi <= 1;

  if (!value) return null;

  const rawDaily: [string, number][] = value.map(([date, value]) => [date, round(value, 3)]);
  const width = smallScreen ? 60 : medScreen ? 100 : 136;
  const height = 40;
  const margin = { top: 5, right: 5, bottom: 5, left: 5 };

  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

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
    green: "#58BD7D",
    red: "#FF6838",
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
  return (
    <Menu>
      <MenuButton
        sx={{ variant: "buttons.primaryOutline", p: "1.1rem", m: "0 auto" }}
        onClick={(e) => e.stopPropagation()}
      >
        <Icon name="threeDots" size="1.4rem" />
      </MenuButton>
      <MenuPopover
        sx={{ variant: "popover.primary", minWidth: "15.2rem" }}
        onClick={(e) => e.stopPropagation()}
      >
        <MenuItems>
          <Link href={`/${getNetwork()}/rates/${symbol}?action=short`}>
            <MenuItem sx={{ variant: "popover.item.primary" }} onSelect={doNothing}>
              <Flex sx={{ alignItems: "center", justifyContent: "space-between" }}>
                Earn fixed <Icon size="0.8rem" name="chevronRight" />
              </Flex>
            </MenuItem>
          </Link>
          <Link href={`/${getNetwork()}/rates/${symbol}?action=long`}>
            <MenuItem sx={{ variant: "popover.item.primary" }} onSelect={doNothing}>
              <Flex sx={{ alignItems: "center", justifyContent: "space-between" }}>
                Go Long <Icon size="0.8rem" name="chevronRight" />
              </Flex>
            </MenuItem>
          </Link>
          <Link href={`/${getNetwork()}/rates/${symbol}?action=short`}>
            <MenuItem sx={{ variant: "popover.item.primary" }} onSelect={doNothing}>
              <Flex sx={{ alignItems: "center", justifyContent: "space-between" }}>
                Go Short <Icon size="0.8rem" name="chevronRight" />
              </Flex>
            </MenuItem>
          </Link>
        </MenuItems>
      </MenuPopover>
    </Menu>
  );
}

export default function Rates({ overview }: InferGetStaticPropsType<typeof getStaticProps>): JSX.Element {
  const [ratesTableFilters, setRatesTableFilter, setSenseOnly, setInWalletOnly] = useUiStore((state) => [
    state.ratesTableFilters,
    state.setRatesTableFilter,
    state.setSenseOnly,
    state.setInWalletOnly,
  ]);

  const bpi = useBreakpointIndex();
  const { data: supportedTargets } = useSWR("sense-supported", chainApi.getSenseSupportedTargets);

  const account = useAccountsStore((state) => state.currentAccount);
  const tokens = useMemo(() => Object.keys(overview), [overview]);
  const { balances } = useWalletBalances(tokens, account?.address);

  const rows = useMemo(() => {
    if (overview === undefined) return [];

    const { protocol, underlying, senseOnly, inWalletOnly } = ratesTableFilters;
    const filter = (data: any) =>
      (protocol === "default" || data.protocol === protocol) &&
      (underlying === "default" || data.underlying === underlying) &&
      (!senseOnly || supportedTargets?.has(data.symbol)) &&
      (!inWalletOnly || (balances && !balances[data.symbol].eq(0)));

    return Object.entries(overview)
      .map((entry) => getRow(entry, supportedTargets, balances))
      .filter(filter);
  }, [overview, balances, ratesTableFilters]);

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
          supportedTargets && supportedTargets.has(row.values.symbol) ? (
            <ExtraYieldCell symbol={row.values.symbol} />
          ) : null,
      },
    ];

    const bigScreenColumns = bigScreen
      ? unfiltered
      : unfiltered.filter((column) => column.Header !== "30d APY");

    const columns = account
      ? bigScreenColumns
      : bigScreenColumns.filter((column) => column.Header !== "Balance");

    return columns;
  }, [rows, account, bpi, supportedTargets]);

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

  const protocols = useMemo(
    () => (overview ? [...new Set(Object.values(overview).map((d: any) => d.protocol))].sort() : undefined),
    [overview]
  );

  const underlyings = useMemo<string[] | undefined>(
    () => (overview ? [...new Set(Object.values(overview).map((d: any) => d.underlying))].sort() : undefined),
    [overview]
  );
  const { balances: underlyingBalances } = useWalletBalances(underlyings ?? [], account?.address);

  return (
    <PrimaryLayout showFooter={false} showHeader={false}>
      <Head>
        <title>Rates Overview</title>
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
            position: "relative",
          }}
        >
          <Box sx={{ width: "100%", mt: 5, mb: [3, 5] }}>
            <Heading
              as="h1"
              sx={{
                fontSize: ["2.8rem", "4.0rem", "4.8rem"],
                zIndex: 1,
                position: "relative",
                fontWeight: "body",
              }}
            >
              Explore DeFi Yields
            </Heading>
            <Heading
              as="h2"
              sx={{
                pt: 2,
                fontSize: [3, 4],
                fontFamily: "body",
                color: "headerGray",
                fontWeight: "normal",
                zIndex: 1,
                position: "relative",
              }}
            >
              Take long/short bets on the future yields of Sense-supported assets
            </Heading>
          </Box>
          <Flex
            sx={{
              flexDirection: ["column", "row"],
              alignItems: "center",
              width: "auto",
              mb: 3,
              mx: [4, 0],
            }}
          >
            <Dropdown.Root title="Protocol">
              <Dropdown.Input
                defaultValue={ratesTableFilters.protocol}
                onChange={(value) => setRatesTableFilter("protocol", value)}
              >
                <Dropdown.Button defaultSelected={ratesTableFilters.protocol === "default"} />
                <Dropdown.Popover>
                  <Dropdown.List>
                    {protocols ? (
                      <>
                        <Dropdown.Option value="default">Select</Dropdown.Option>
                        {protocols.map((protocol) => (
                          <Dropdown.Option value={protocol} key={protocol}>
                            {protocol}
                          </Dropdown.Option>
                        ))}
                      </>
                    ) : (
                      <Skeleton width={80} />
                    )}
                  </Dropdown.List>
                </Dropdown.Popover>
              </Dropdown.Input>
            </Dropdown.Root>

            <Dropdown.Root title="Underlying">
              <Dropdown.Input
                defaultValue={ratesTableFilters.underlying}
                onChange={(value) => setRatesTableFilter("underlying", value)}
              >
                <Dropdown.Button defaultSelected={ratesTableFilters.underlying === "default"} />
                <Dropdown.Popover>
                  <Dropdown.List sx={{ width: "16rem" }}>
                    {underlyings ? (
                      <>
                        <Dropdown.Option value="default">Select</Dropdown.Option>
                        {underlyings.map((underlying) => (
                          <Dropdown.Option value={underlying} key={underlying} label={underlying}>
                            <Flex sx={{ alignItems: "center", justifyContent: "space-between" }}>
                              <Text sx={{ fontSize: 2, fontWeight: "body" }}>{underlying}</Text>
                              <Text>
                                {underlyingBalances !== undefined ? (
                                  underlyingBalances[underlying]?.toFormat(3) ?? "0.00"
                                ) : (
                                  <Skeleton />
                                )}
                              </Text>
                            </Flex>
                          </Dropdown.Option>
                        ))}
                      </>
                    ) : (
                      <Skeleton width={80} />
                    )}
                  </Dropdown.List>
                </Dropdown.Popover>
              </Dropdown.Input>
            </Dropdown.Root>

            <Flex sx={{ alignItems: "center", justifyContent: "center", ml: 3 }}>
              <Label htmlFor="sense-supported" sx={{ fontSize: 2, flex: 1, mr: 2 }}>
                Sense-supported
              </Label>
              <Box>
                <Switch
                  id="sense-supported"
                  disabled={!supportedTargets}
                  defaultChecked={ratesTableFilters.senseOnly}
                  onChange={(e) => {
                    setSenseOnly(e.target.checked);
                  }}
                />
              </Box>
            </Flex>

            {account && (
              <Flex sx={{ alignItems: "center", justifyContent: "center", ml: 3 }}>
                <Label htmlFor="in-wallet" sx={{ fontSize: 2, flex: 1, mr: 2 }}>
                  In-wallet
                </Label>
                <Box>
                  <Switch
                    id="in-wallet"
                    disabled={!balances}
                    defaultChecked={ratesTableFilters.inWalletOnly}
                    onChange={(e) => {
                      setInWalletOnly(e.target.checked);
                    }}
                  />
                </Box>
              </Flex>
            )}
          </Flex>
          <table
            {...table.getTableProps()}
            sx={{ width: "100%", borderSpacing: 0, borderCollapse: "separate" }}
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
                            <Icon
                              name={column.isSortedDesc ? "chevronDown" : "chevronLeft"}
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
                            py: [3, 3, 3, 4],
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
