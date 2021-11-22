/** @jsxImportSource theme-ui */
import { Box, Text, Button, Flex, Heading, Card, Grid, Switch, Label } from "theme-ui";
import { GetStaticPathsResult, GetStaticPropsResult, InferGetStaticPropsType } from "next";
import { Menu, MenuItems, MenuButton, MenuItem, MenuPopover } from "@reach/menu-button";
import Link from "next/link";
import { useRouter } from "next/router";
import Head from "next/head";
import dayjs from "dayjs";
import { useEffect, useMemo } from "react";
import { useTable, useSortBy, usePagination } from "react-table";
import round from "lodash/round";
import { Area } from "@visx/shape";
import { curveMonotoneX } from "@visx/curve";
import { max, extent, min } from "d3-array";
import { scaleTime, scaleLinear } from "@visx/scale";
import { ListboxInput, ListboxButton, ListboxPopover, ListboxList, ListboxOption } from "@reach/listbox";
import { useHotkeys } from "react-hotkeys-hook";
import Skeleton from "react-loading-skeleton";
import { useBreakpointIndex } from "@theme-ui/match-media";
import Image from "next/image";
import { Stack } from "raam";
import useSWR from "swr";

import cache from "@/lib/api/cache";
import { fadeIn } from "@/lib/animation/keyframes";
import PrimaryLayout from "@/components/Layouts/Primary";
import { getNetwork } from "@/lib/network";
import Icon from "@/components/Icon";
import { getSymbolOverview } from "@/lib/api/db";
import { chainApi } from "@/lib/api";
import { getTickerMetadata } from "@/lib/utils";
import useUiStore from "@/stores/ui";
import Tooltip from "@/components/Tooltip";
import KeyboardKey from "@/components/KeyboardKey";
import { SupportedNetworks } from "@/lib/constants";
import { useWalletBalances } from "@/lib/hooks";
import useAccountsStore from "@/stores/accounts";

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
  const router = useRouter();

  const tokens = useMemo(() => Object.keys(overview), [overview]);
  const { balances } = useWalletBalances(tokens, account?.address);

  const rows = useMemo(() => {
    if (overview === undefined) return [];
    const _rows: {
      symbol: string;
      balance: string | undefined;
      current: number;
      avg7D: number;
      avg30D: number;
      rawDaily: [string, number][];
      extraYield: boolean;
    }[] = [];

    const data = { ...overview };
    const { protocol, underlying, senseOnly, inWalletOnly } = ratesTableFilters;
    if (protocol !== "default") {
      for (const symbol in data) {
        if (data[symbol].protocol !== protocol) {
          delete data[symbol];
        }
      }
    }

    if (underlying !== "default") {
      for (const symbol in data) {
        if (data[symbol].underlying !== underlying) {
          delete data[symbol];
        }
      }
    }

    if (senseOnly) {
      for (const symbol in data) {
        if (!supportedTargets?.has(symbol)) {
          delete data[symbol];
        }
      }
    }

    if (inWalletOnly) {
      for (const symbol in data) {
        if (balances && balances[symbol].eq(0)) {
          delete data[symbol];
        }
      }
    }

    for (const symbol in data) {
      const daily = data[symbol].daily || [];

      const last7 = daily.slice(-7);
      const avg7D = round(last7.reduce((acc, [_, value]) => value + acc, 0) / 7, 2);

      const last30 = daily.slice(-30);
      const avg30D = round(
        last30.reduce((acc, [_, value]) => value + acc, 0) / Math.min(30, daily.length),
        2
      );

      const balance = !balances ? undefined : balances[symbol] ? balances[symbol].toFixed(2) : "0.00";

      _rows.push({
        symbol,
        balance,
        current: round(data[symbol].latest, 2),
        avg7D,
        avg30D,
        rawDaily: daily,
        extraYield: (supportedTargets && supportedTargets.has(symbol)) ?? false,
      });
    }
    return _rows;
  }, [overview, balances, ratesTableFilters]);

  const columns = useMemo(() => {
    const medScreen = bpi == 2;
    const smallScreen = bpi <= 1;
    let _columns = [
      {
        Header: "Symbol",
        accessor: "symbol",
        Cell: ({ value }) => {
          const title = getTickerMetadata(value)?.title;
          if (!title) {
            return <Text sx={{ fontWeight: "bold", cursor: "pointer" }}>{value}</Text>;
          } else {
            return (
              <Flex sx={{ position: "relative", cursor: "pointer" }} key={value}>
                <Text sx={{ fontWeight: "bold", position: "relative", whiteSpace: "nowrap" }}>{value}</Text>
                <Text sx={{ fontSize: 0, position: "absolute", top: "2.2rem", whiteSpace: "nowrap" }}>
                  {title}
                </Text>
              </Flex>
            );
          }
        },
      },
      {
        Header: "Balance",
        accessor: "balance",
        Cell: ({ value }) => (value ? <Text>{value}</Text> : <Skeleton />),
      },
      {
        Header: "APY",
        accessor: "current",
        Cell: ({ value }) => <Text>{value}%</Text>,
      },
      {
        Header: "7d APY",
        accessor: "avg7D",
        Cell: ({ value }) => <Text>{value}%</Text>,
      },
      {
        Header: "30d APY",
        accessor: "avg30D",
        Cell: ({ value }) => <Text>{value}%</Text>,
      },
      {
        Header: "Last 30 Days",
        accessor: "rawDaily",
        Cell: ({ value: _v }) => {
          if (!_v) return null;
          const rawDaily: [string, number][] = _v.map(([date, value]) => [date, round(value, 3)]);
          const width = smallScreen ? 60 : medScreen ? 100 : 136;
          const height = 40;
          const margin = { top: 5, right: 5, bottom: 5, left: 5 };

          const innerWidth = width - margin.left - margin.right;
          const innerHeight = height - margin.top - margin.bottom;

          const color = rawDaily[rawDaily.length - 1][1] < rawDaily[0][1] ? "red" : "green";
          const dateScale = scaleTime({
            range: [margin.left, innerWidth + margin.left],
            domain: extent(rawDaily, (d) => new Date(d[0])) as [Date, Date],
          });

          const rateScale = scaleLinear({
            range: [innerHeight + margin.top, margin.top],
            domain: [min(rawDaily, (d) => d[1]), max(rawDaily, (d) => d[1])],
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
        },
      },
      {
        Header: "Extra Yield",
        accessor: "extraYield",
        Cell: ({ row }) =>
          supportedTargets && supportedTargets.has(row.values.symbol) ? (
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
                  <MenuItem
                    sx={{ variant: "popover.item.primary" }}
                    onSelect={() => {
                      router.push(`/${getNetwork()}/rates/${row.values.symbol}?action=fix`);
                    }}
                  >
                    <Flex sx={{ alignItems: "center", justifyContent: "space-between" }}>
                      Earn fixed <Icon size="0.8rem" name="chevronRight" />
                    </Flex>
                  </MenuItem>
                  <MenuItem
                    sx={{ variant: "popover.item.primary" }}
                    onSelect={() => {
                      router.push(`/${router.query.network}/rates/${row.values.symbol}?action=long`);
                    }}
                  >
                    <Flex sx={{ alignItems: "center", justifyContent: "space-between" }}>
                      Go Long <Icon size="0.8rem" name="chevronRight" />
                    </Flex>
                  </MenuItem>
                  <MenuItem
                    sx={{ variant: "popover.item.primary" }}
                    onSelect={() => {
                      router.push(`/${router.query.network}/rates/${row.values.symbol}?action=short`);
                    }}
                  >
                    <Flex sx={{ alignItems: "center", justifyContent: "space-between" }}>
                      Go Short <Icon size="0.8rem" name="chevronRight" />
                    </Flex>
                  </MenuItem>
                </MenuItems>
              </MenuPopover>
            </Menu>
          ) : (
            <></>
          ),
      },
    ];
    if (medScreen || smallScreen) {
      _columns = _columns.filter((column) => column.Header !== "30d APY");
    }
    if (!account) {
      _columns = _columns.filter((column) => column.Header !== "Balance");
    }
    return _columns;
  }, [rows, account, bpi, supportedTargets]);

  const {
    getTableProps,
    getTableBodyProps,
    headerGroups,
    prepareRow,
    page,
    canPreviousPage,
    canNextPage,
    pageCount,
    nextPage,
    previousPage,
    state: { pageIndex },
  } = useTable(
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

  // If the page index changes, scroll to top
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pageIndex]);

  useHotkeys(
    "j",
    () => {
      if (canNextPage) nextPage();
    },
    {},
    [canNextPage, nextPage, pageIndex]
  );

  useHotkeys(
    "k",
    () => {
      if (canPreviousPage) previousPage();
    },
    {},
    [canNextPage, nextPage, pageIndex]
  );

  const protocols = useMemo(() => {
    if (!overview) {
      return undefined;
    } else {
      // @ts-ignore
      return [...new Set(Object.values(overview).map((d) => d.protocol))].sort();
    }
  }, [overview]);

  const underlyings = useMemo(() => {
    if (!overview) {
      return undefined;
    } else {
      // @ts-ignore
      return [...new Set(Object.values(overview).map((d) => d.underlying))].sort();
    }
  }, [overview]);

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
          height: ["50.0rem", "50.0rem", "50.0rem", "50.0rem", "60.0rem"], // 52.8rem
          position: "absolute",
          ".rates-hero": {
            // borderRadius: "roundish",
          },
        }}
      >
        <Image
          src="/images/hero-gradient-3.png"
          layout="fill"
          loading="eager"
          className="rates-hero"
          quality={50}
        />
      </div>

      <Flex sx={{ my: 8, mt: [3, 8], pt: 5, zIndex: 1, justifyContent: "center" }}>
        <Card
          sx={{
            backgroundColor: "white",
            animation: `${fadeIn} 750ms ease`,
            borderRadius: ["0rem", "0rem", "0rem", "roundish"],
            width: "100%",
            boxShadow: "lightPrimary",
            border: "none",
            maxWidth: "128.0rem",
            px: [2, 4, 6, 8, 9],
            py: [3, 8, 8, 8, 8],
            mx: [0, 0, 0, 8, 9],
            height: "100%",
            zIndex: 1,
            position: "relative",
          }}
        >
          {/* <Icon
            name="telescope"
            sx={{ mr: 3, position: "absolute", top: 16, left: 16, width: "2.4rem", height: "auto" }}
          /> */}

          <Box sx={{ width: "100%", textAlign: "center", mt: 5, mb: [3, 5] }}>
            <Heading
              as="h1"
              sx={{ fontSize: ["2.8rem", "4.0rem", "4.8rem"], zIndex: 1, position: "relative" }}
            >
              Explore DeFi Yields
            </Heading>
          </Box>
          <Box>
            <Grid
              sx={{
                alignItems: "center",
                width: "100%",
                mb: 3,
                mx: 3,
              }}
              columns="repeat(4, min-content)"
            >
              {/* <Button
                onClick={() => setFilterBtn("MOST ACTIVE")}
                sx={{
                  backgroundColor: "inherit",
                  color: "text",
                  width: "fit-content",
                  px: 3,
                  py: 1,
                  borderRadius: "medium",
                  transition: "background 0.15s ease, color 0.15s ease",
                  ...(filterBtn === "MOST ACTIVE" && {
                    backgroundColor: "#353945",
                    color: "white",
                  }),
                }}
              >
                Most Active
              </Button> */}
            </Grid>

            <Flex
              sx={{
                flexDirection: ["column", "row"],
                alignItems: "center",
                justifyContent: "center",
                width: "auto",
                mb: 3,
                mx: [4, 0],
              }}
            >
              <Flex sx={{ alignItems: "center", mr: 2 }}>
                <Text>Protocol</Text>
                <ListboxInput
                  defaultValue={ratesTableFilters.protocol}
                  onChange={(value) => setRatesTableFilter("protocol", value)}
                >
                  <ListboxButton
                    arrow={
                      <Flex>
                        <Icon name="chevronDown" size={"1.2rem"} sx={{ color: "text" }} />
                      </Flex>
                    }
                    sx={{
                      border: "none",
                      cursor: "pointer",
                      color: ratesTableFilters.protocol === "default" ? "#777e90" : "text",
                      opacity: ratesTableFilters.protocol === "default" ? 0.75 : 1,
                    }}
                  />
                  <ListboxPopover sx={{ zIndex: 1 }}>
                    <ListboxList>
                      {protocols ? (
                        <>
                          <ListboxOption value="default">Select</ListboxOption>
                          {protocols.map((protocol) => (
                            <ListboxOption value={protocol} key={protocol}>
                              {protocol}
                            </ListboxOption>
                          ))}
                        </>
                      ) : (
                        <Skeleton width={80} />
                      )}
                    </ListboxList>
                  </ListboxPopover>
                </ListboxInput>
              </Flex>

              <Flex sx={{ alignItems: "center", ml: 2 }}>
                <Text>Underlying</Text>
                <ListboxInput
                  defaultValue={ratesTableFilters.underlying}
                  onChange={(value) => setRatesTableFilter("underlying", value)}
                >
                  <ListboxButton
                    arrow={
                      <Flex>
                        <Icon name="chevronDown" size={"1.2rem"} sx={{ color: "text" }} />
                      </Flex>
                    }
                    sx={{
                      border: "none",
                      cursor: "pointer",
                      color: ratesTableFilters.underlying === "default" ? "#777e90" : "text",
                      opacity: ratesTableFilters.underlying === "default" ? 0.75 : 1,
                    }}
                  />
                  <ListboxPopover sx={{ zIndex: 1 }}>
                    <ListboxList>
                      {underlyings ? (
                        <>
                          <ListboxOption value="default">Select</ListboxOption>
                          {underlyings.map((underlying) => (
                            <ListboxOption value={underlying} key={underlying}>
                              {underlying}
                            </ListboxOption>
                          ))}
                        </>
                      ) : (
                        <Skeleton width={80} />
                      )}
                    </ListboxList>
                  </ListboxPopover>
                </ListboxInput>
              </Flex>

              <Flex sx={{ alignItems: "center", justifyContent: "center", ml: 3 }}>
                <Label htmlFor="sense-supported" sx={{ fontSize: 2, flex: 1, mr: 2 }}>
                  Sense-supported
                </Label>
                <Box>
                  <Switch
                    id="sense-supported"
                    disabled={!supportedTargets}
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
                      onChange={(e) => {
                        setInWalletOnly(e.target.checked);
                      }}
                    />
                  </Box>
                </Flex>
              )}
            </Flex>
          </Box>
          <table {...getTableProps()} sx={{ width: "100%", borderSpacing: 0 }}>
            <thead sx={{ borderBottom: "0.1rem solid #E6E8EC" }}>
              {headerGroups.map((headerGroup, i) => (
                <tr {...headerGroup.getHeaderGroupProps()} key={i}>
                  {headerGroup.headers.map((column, j) => (
                    <th
                      {...column.getHeaderProps(
                        column.id !== "rawDaily" && column.id !== "extraYield"
                          ? column.getSortByToggleProps()
                          : undefined
                      )}
                      sx={{
                        p: 3,
                        px: [1, 2, 4],
                        pr: j === 0 ? [4, 4] : null,
                        textAlign: j === 6 ? "center" : "left",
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
            <tbody {...getTableBodyProps()}>
              {page.map((row) => {
                prepareRow(row);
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
                      {row.cells.map((cell, i) => (
                        <td
                          {...cell.getCellProps()}
                          sx={{
                            p: 3,
                            px: [1, 2, 4],
                            width: i === row.cells.length - 2 ? "1%" : null, // don't stretch the second last cell (the graph) of each row
                            transition: "opacity 0.2s ease",
                            opacity: cell.column.id === "extraYield" && !supportedTargets ? 0 : 1,
                          }}
                          key={i}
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

          <Flex sx={{ mx: 3, mt: 4, justifyContent: ["center", "space-between"] }}>
            {/* <Button onClick={() => gotoPage(0)} disabled={!canPreviousPage}>
              {"<<"}
            </Button>{" "} */}
            <div />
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
                onClick={() => previousPage()}
                disabled={!canPreviousPage}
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
                onClick={() => nextPage()}
                disabled={!canNextPage}
              >
                <Icon name="chevronRight" size={["1.6rem", "1.2rem"]} />
              </Button>{" "}
              <Flex
                sx={{ display: "inline-flex", alignItems: "center", color: "text", fontSize: ["1.8rem", 2] }}
              >
                <span sx={{ pl: 2 }}>
                  Page <strong>{pageIndex + 1} </strong>of <strong>{Math.max(pageCount, 1)}</strong>{" "}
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
