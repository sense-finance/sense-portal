/** @jsxImportSource theme-ui */
import { Box, Text, Button, Flex, Heading, Card, Grid, jsx } from "theme-ui";
import Link from "next/link";
import Head from "next/head";
import { useEffect, useMemo } from "react";
import { useTable, useSortBy, usePagination } from "react-table";
import round from "lodash/round";
import { Area } from "@visx/shape";
import { curveMonotoneX } from "@visx/curve";
import { max, extent, min } from "d3-array";
import { scaleTime, scaleLinear } from "@visx/scale";
import { ListboxInput, ListboxButton, ListboxPopover, ListboxList, ListboxOption } from "@reach/listbox";
import ReactTooltip from "react-tooltip";
import { useHotkeys } from "react-hotkeys-hook";
import Skeleton from "react-loading-skeleton";
import { useBreakpointIndex } from "@theme-ui/match-media";
import Image from "next/image";

import { fadeIn } from "@/lib/keyframes";
import PrimaryLayout from "@/components/Layouts/Primary";
import { getNetwork } from "@/lib/network";
import Icon from "@/components/Icon";
import { getSymbolOverview } from "@/lib/api/db";
import { getTickerTitle } from "@/lib/utils";
import theme from "@/lib/theme";
import useUiStore from "@/stores/ui";

export default function Rates({ overview }) {
  const [ratesTableFilters, setRatesTableFilter] = useUiStore((state) => [
    state.ratesTableFilters,
    state.setRatesTableFilter,
  ]);

  const bpi = useBreakpointIndex();

  const rows = useMemo(() => {
    if (overview === undefined) return [];
    const _rows: {
      symbol: string;
      current: number;
      avg7D: number;
      avg30D: number;
      rawDaily: [string, number][];
    }[] = [];

    const data = { ...overview };
    const filterProtocol = ratesTableFilters.protocol;
    if (filterProtocol !== "default") {
      for (const symbol in data) {
        if (data[symbol].protocol !== filterProtocol) {
          delete data[symbol];
        }
      }
    }

    const filterUnderlying = ratesTableFilters.underlying;
    if (filterUnderlying !== "default") {
      for (const symbol in data) {
        if (data[symbol].underlying !== filterUnderlying) {
          delete data[symbol];
        }
      }
    }
    for (const symbol in data) {
      const daily = data[symbol].daily;

      const last7 = daily.slice(-7);
      const avg7D = round(last7.reduce((acc, [_, value]) => value + acc, 0) / 7, 2);

      const last30 = daily.slice(-30);
      const avg30D = round(
        last30.reduce((acc, [_, value]) => value + acc, 0) / Math.min(30, daily.length),
        2
      );

      _rows.push({
        symbol,
        current: round(data[symbol].latest, 2),
        avg7D,
        avg30D,
        rawDaily: daily,
      });
    }
    return _rows;
  }, [overview, ratesTableFilters]);

  const columns = useMemo(() => {
    const medScreen = bpi == 2;
    const smallScreen = bpi <= 1;
    let _columns = [
      {
        Header: "Symbol",
        accessor: "symbol",
        Cell: ({ value }) => {
          const title = getTickerTitle(value);
          if (title === null) {
            return <Text sx={{ fontWeight: "bold", cursor: "pointer" }}>{value}</Text>;
          } else {
            return (
              <Flex sx={{ position: "relative", cursor: "pointer" }} key={value}>
                <Text sx={{ fontWeight: "bold", position: "relative", whiteSpace: "nowrap" }}>{value}</Text>
                <Text sx={{ fontSize: 0, position: "absolute", top: "22px", whiteSpace: "nowrap" }}>
                  {title}
                </Text>
              </Flex>
            );
          }
        },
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
    ];
    if (medScreen || smallScreen) {
      _columns = _columns.filter((column) => column.Header !== "30d APY");
    }
    return _columns;
  }, [rows, bpi]);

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
    [canNextPage, nextPage]
  );

  useHotkeys(
    "k",
    () => {
      if (canPreviousPage) previousPage();
    },
    {},
    [canNextPage, nextPage]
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
          height: ["500px", "500px", "500px", "500px", "600px"], // 528px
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

      <ReactTooltip
        place="bottom"
        type="info"
        effect="solid"
        sx={{ boxShadow: "lightPrimary", opacity: "1", color: "text" }}
        html={true}
        textColor={theme.colors.text}
        backgroundColor={"#fff"}
        border={false}
      />

      <Flex sx={{ my: 8, mt: [3, 8], pt: 5, zIndex: 1, justifyContent: "center" }}>
        <Card
          sx={{
            backgroundColor: "white",
            animation: `${fadeIn} 750ms ease`,
            borderRadius: ["0px", "0px", "0px", "roundish"],
            width: ["100%", "100%", "100%", "auto"],
            boxShadow: "lightPrimary",
            border: "none",
            maxWidth: "1280px",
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
            sx={{ mr: 3, position: "absolute", top: 16, left: 16, width: "24px", height: "auto" }}
          /> */}

          <Box sx={{ width: "100%", textAlign: "center", mt: 5, mb: [3, 5] }}>
            <Heading as="h1" sx={{ fontSize: ["28px", "40px", "48px"], zIndex: 1, position: "relative" }}>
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
                        <Icon name="chevronDown" size={"12px"} sx={{ color: "text" }} />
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
                        <Icon name="chevronDown" size={"12px"} sx={{ color: "text" }} />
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
            </Flex>
          </Box>
          <table {...getTableProps()} sx={{ width: "100%", borderSpacing: 0 }}>
            <thead sx={{ borderBottom: "1px solid #E6E8EC" }}>
              {headerGroups.map((headerGroup, i) => (
                <tr {...headerGroup.getHeaderGroupProps()} key={i}>
                  {headerGroup.headers.map((column, j) => (
                    <th
                      {...column.getHeaderProps(
                        column.id !== "rawDaily" ? column.getSortByToggleProps() : undefined
                      )}
                      sx={{
                        p: 3,
                        px: [2, 4, 6],
                        pr: j === 0 ? [4, 4] : null,
                        textAlign: "left",
                        cursor: "default !important",
                      }}
                      key={`${i}${j}`}
                    >
                      <Text
                        sx={{ color: "#777E90", fontWeight: "body", fontSize: [1, 2], cursor: "pointer" }}
                      >
                        {column.render("Header")}
                        <span sx={{ alignItems: "center", ml: 2 }}>
                          {column.isSorted ? (
                            column.isSortedDesc ? (
                              <Icon name="chevronDown" size={"12px"} />
                            ) : (
                              <Icon name="chevronUp" size={"12px"} />
                            )
                          ) : null}
                        </span>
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
                      sx={{
                        transition: "background 0.15s ease",
                        "&:hover": {
                          bg: "muted",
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
                            px: [2, 4, 6],
                            width: i === row.cells.length - 1 ? "1%" : null, // don't stretch the last cell of each row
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
                  "&:disabled": {
                    opacity: 0.5,
                    cursor: "default",
                  },
                }}
                onClick={() => previousPage()}
                disabled={!canPreviousPage}
              >
                <Icon name="chevronLeft" size={["16px", "12px"]} />
              </Button>{" "}
              <Button
                sx={{
                  backgroundColor: "inherit",
                  color: "text",
                  width: "fit-content",
                  px: 3,
                  py: 1,
                  borderRadius: "roundish",
                  "&:disabled": {
                    opacity: 0.5,
                    cursor: "default",
                  },
                }}
                onClick={() => nextPage()}
                disabled={!canNextPage}
              >
                <Icon name="chevronRight" size={["16px", "12px"]} />
              </Button>{" "}
              <Flex
                sx={{ display: "inline-flex", alignItems: "center", color: "text", fontSize: ["18px", 2] }}
              >
                <span>
                  Page <strong>{pageIndex + 1} </strong>of <strong>{pageCount}</strong>{" "}
                </span>
                {/* {bpi > 0 ? (
                  <Text
                    data-tip={`<div><strong>Shortcuts</strong><div style="display: grid;">
                    <div>Next page 
                    <span style="font-family: -apple-system, BlinkMacSystemFont, 'avenir next';
                      font-size: 14px;
                      font-weight: 500;
                      box-shadow: 0 0 0 1px #dedede, 1px 1px 0 1px #e8e8e8;
                      margin: 0 4px;
                      min-width: 6px;
                      padding-left: 4px;
                      padding-right: 4px;
                      padding-bottom: 2px;
                      text-align: center;
                      white-space: nowrap;
                      border-radius: .25rem;">j</span>
                    </div><div>Previous page 
                    <span style="font-family: -apple-system, BlinkMacSystemFont, 'avenir next';
                      font-size: 14px;
                      font-weight: 500;
                      box-shadow: 0 0 0 1px #dedede, 1px 1px 0 1px #e8e8e8;
                      margin: 0 4px;
                      min-width: 6px;
                      padding-left: 4px;
                      padding-right: 4px;
                      text-align: center;
                      white-space: nowrap;
                      border-radius: .25rem;">k</span>
                      </div></div></div>`}
                    sx={{ ml: 3, zIndex: 10 }}
                  >
                    {" "}
                    <Flex>
                      <Icon name="info" size={3} sx={{ color: "text", opacity: 0.75 }} />{" "}
                    </Flex>{" "}
                  </Text>
                ) : null} */}
              </Flex>
            </Box>
          </Flex>
        </Card>
      </Flex>
    </PrimaryLayout>
  );
}

export async function getStaticProps() {
  // TODO: parameterized page size and sort
  const overview = await getSymbolOverview();

  if (!overview) {
    return {
      notFound: true,
    };
  }

  return {
    props: {
      overview,
    },
    revalidate: 10,
  };
}

export async function getStaticPaths() {
  return { paths: [{ params: { network: "eth-mainnet" } }], fallback: "blocking" };
}
