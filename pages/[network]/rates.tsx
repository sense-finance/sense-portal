/** @jsxImportSource theme-ui */
import { Box, Text, Button, Flex, Heading, Card, Grid, Link as ExternalLink, jsx } from 'theme-ui';
import Link from 'next/link';
import Head from 'next/head';
import { useEffect, useMemo, useState } from 'react';
import { useTable, useSortBy, usePagination } from 'react-table';
import Image from 'next/image';
import ParentSize from '@visx/responsive/lib/components/ParentSize';
import round from 'lodash/round';
import { Area } from '@visx/shape';
import { curveMonotoneX } from '@visx/curve';
import { max, extent, min } from 'd3-array';
import { scaleTime, scaleLinear } from '@visx/scale';
import { ListboxInput, ListboxButton, ListboxPopover, ListboxList, ListboxOption } from '@reach/listbox';
import ReactTooltip from 'react-tooltip';
import { useHotkeys } from 'react-hotkeys-hook';
import { Wrap } from 'raam';
import Skeleton from 'react-loading-skeleton';

import { fadeIn } from '@/lib/keyframes';
import PrimaryLayout from '@/components/Layouts/Primary';
import { getNetwork } from '@/lib/network';
import Icon from '@/components/Icon';
import { getSymbolOverview } from '@/lib/api/db';
import theme from '@/lib/theme';
import { useBreakpointIndex } from '@theme-ui/match-media';

export default function Rates({ overview }) {
  const [filterUnderlying, setFilterUnderlying] = useState<null | string>(null);
  const [filterProtocol, setFilterProtocol] = useState<null | string>(null);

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
    if (filterProtocol && filterProtocol !== 'default') {
      for (const symbol in data) {
        if (data[symbol].protocol !== filterProtocol) {
          delete data[symbol];
        }
      }
    }

    if (filterUnderlying && filterUnderlying !== 'default') {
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
        current: round(daily[daily.length - 1][1], 2),
        avg7D,
        avg30D,
        rawDaily: daily,
      });
    }
    return _rows;
  }, [overview, filterUnderlying, filterProtocol]);

  const columns = useMemo(() => {
    const medScreen = bpi == 2;
    const smallScreen = bpi <= 1;
    let _columns = [
      {
        Header: 'Symbol',
        accessor: 'symbol',
        Cell: ({ value }) => <Text sx={{ fontWeight: 'bold' }}>{value}</Text>,
      },
      {
        Header: 'APY',
        accessor: 'current',
        Cell: ({ value }) => <Text>{value}%</Text>,
      },
      {
        Header: '7d APY',
        accessor: 'avg7D',
        Cell: ({ value }) => <Text>{value}%</Text>,
      },
      {
        Header: '30d APY',
        accessor: 'avg30D',
        Cell: ({ value }) => <Text>{value}%</Text>,
      },
      {
        Header: 'Last 30 Days',
        accessor: 'rawDaily',
        Cell: ({ value: _v }) => {
          if (!_v) return null;
          const rawDaily: [string, number][] = _v.map(([date, value]) => [date, round(value, 1)]);
          const width = smallScreen ? 80 : 136;

          const color = rawDaily[rawDaily.length - 1][1] < rawDaily[0][1] ? 'red' : 'green';
          const dateScale = scaleTime({
            range: [0, width],
            domain: extent(rawDaily, (d) => new Date(d[0])) as [Date, Date],
          });

          const rateScale = scaleLinear({
            range: [40, 0],
            domain: [min(rawDaily, (d) => d[1]), max(rawDaily, (d) => d[1])],
            nice: true,
          });

          const colors = {
            green: '#58BD7D',
            red: '#FF6838',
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
    if (medScreen) {
      _columns = _columns.filter((column) => column.Header !== '30d APY');
    } else if (smallScreen) {
      console.log('small');
      _columns = _columns.filter((column) => column.Header !== '30d APY');
    }
    return _columns;
  }, [rows, bpi]);

  const {
    getTableProps,
    getTableBodyProps,
    headerGroups,
    prepareRow,
    page,
    gotoPage,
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
            id: 'symbol',
            desc: false,
          },
        ],
      },
    },
    useSortBy,
    usePagination
  );

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);

  useHotkeys(
    'j',
    () => {
      if (canNextPage) {
        nextPage();
      }
    },
    {},
    [canNextPage, nextPage]
  );

  useHotkeys(
    'k',
    () => {
      if (canPreviousPage) {
        previousPage();
      }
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
          height: ['500px', '500px', '500px', '500px', '600px'], // 528px
          position: 'absolute',
          '.rates-hero': {
            // borderRadius: "roundish",
          },
        }}
      >
        <Image
          src="/images/hero-gradient-3.png"
          layout="fill"
          objectFit="cover"
          loading="eager"
          className="rates-hero"
        />
      </div>

      {/* <div
        sx={{
          mt: 3,
          top: 544,
          left: 16,
          right: 16,
          zIndex: -1,
          // maxHeight: "calc(100% - 536px - 30px)",
          // width: "100%",
          height: "528px",
          position: "absolute",
          borderRadius: "roundish",
          backgroundColor: "#f4f4f4",
        }}
      /> */}

      <ReactTooltip
        place="bottom"
        type="info"
        effect="solid"
        sx={{ boxShadow: 'lightPrimary', opacity: '1', color: 'text' }}
        html={true}
        textColor={theme.colors.text}
        backgroundColor={'#fff'}
        border={false}
      />

      <Flex sx={{ my: 8, mt: [6, 8], pt: 5, zIndex: 1, justifyContent: 'center' }}>
        <Card
          sx={{
            backgroundColor: 'white',
            animation: `${fadeIn} 750ms ease`,
            borderRadius: ['0px', 'roundish'],
            wdith: ['100%', 'auto'],
            boxShadow: 'lightPrimary',
            border: 'none',
            maxWidth: '1280px',
            px: [2, 4, 6, 8, 9],
            py: [3, 8, 8, 8, 8],
            mx: [0, 0, 4, 8, 9],
            height: '100%',
            zIndex: 1,
            position: 'relative',
          }}
        >
          {/* <Icon
            name="telescope"
            sx={{ mr: 3, position: "absolute", top: 16, left: 16, width: "24px", height: "auto" }}
          /> */}

          <Box sx={{ width: '100%', textAlign: 'center', mt: 5, mb: [3, 5] }}>
            <Heading as="h1" sx={{ fontSize: ['28px', '40px', '48px'], zIndex: 1, position: 'relative' }}>
              Explore DeFi Yields
            </Heading>
          </Box>
          <Box>
            <Grid
              sx={{
                alignItems: 'center',
                width: '100%',
                mb: 3,
                mx: 3,
              }}
              columns="repeat(4, min-content)"
            >
              {/* <Button
                onClick={() => setFilterBtn("ALL")}
                sx={{
                  backgroundColor: "inherit",
                  color: "text",
                  width: "fit-content",
                  px: 3,
                  py: 1,
                  borderRadius: "medium",
                  transition: "background 0.15s ease, color 0.15s ease",
                  ...(filterBtn === "ALL" && {
                    backgroundColor: "#313A47",
                    color: "white",
                  }),
                }}
              >
                All
              </Button> */}
              {/* <Button
                onClick={() => setFilterBtn("TRENDING")}
                sx={{
                  backgroundColor: "inherit",
                  color: "text",
                  width: "fit-content",
                  px: 3,
                  py: 1,
                  borderRadius: "medium",
                  transition: "background 0.15s ease, color 0.15s ease",
                  ...(filterBtn === "TRENDING" && {
                    backgroundColor: "#353945",
                    color: "white",
                  }),
                }}
              >
                Trending
              </Button> */}
              {/* <Button
                onClick={() => setFilterBtn("TOP MOVERS")}
                sx={{
                  backgroundColor: "inherit",
                  color: "text",
                  width: "fit-content",
                  px: 3,
                  py: 1,
                  borderRadius: "medium",
                  transition: "background 0.15s ease, color 0.15s ease",
                  ...(filterBtn === "TOP MOVERS" && {
                    backgroundColor: "#353945",
                    color: "white",
                  }),
                }}
              >
                Top Movers
              </Button> */}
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
                flexDirection: ['column', 'row'],
                alignItems: ['flex-start', 'center'],
                justifyContent: 'center',
                width: 'auto',
                mb: 3,
                mx: [4, 0],
                // mr: 6,
                // pr: "4px",
              }}
            >
              <Flex sx={{ alignItems: 'center' }}>
                <Text>Protocol:</Text>
                <ListboxInput defaultValue="default" onChange={(value) => setFilterProtocol(value)}>
                  <ListboxButton
                    arrow={
                      <Flex>
                        <Icon name="chevronDown" size={'12px'} sx={{ color: 'text' }} />
                      </Flex>
                    }
                    sx={{ border: 'none', color: '#777e90', opacity: 0.75 }}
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

              <Flex sx={{ alignItems: 'center' }}>
                <Text>Underlying:</Text>
                <ListboxInput defaultValue="default" onChange={(value) => setFilterUnderlying(value)}>
                  <ListboxButton
                    arrow={
                      <Flex>
                        <Icon name="chevronDown" size={'12px'} sx={{ color: 'text' }} />
                      </Flex>
                    }
                    sx={{ border: 'none', color: '#777e90', opacity: 0.75 }}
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
          <table {...getTableProps()} sx={{ width: '100%', borderSpacing: 0 }}>
            <thead sx={{ borderBottom: '1px solid #E6E8EC' }}>
              {headerGroups.map((headerGroup, i) => (
                <tr {...headerGroup.getHeaderGroupProps()} key={i}>
                  {headerGroup.headers.map((column, j) => (
                    <th
                      {...column.getHeaderProps(
                        column.id !== 'rawDaily' ? column.getSortByToggleProps() : undefined
                      )}
                      sx={{
                        p: 3,
                        px: [3, 4, 6],
                        // minWidth: j === 0 ? ["130px", "130px", "140px", "140px", "140px"] : "auto",
                        textAlign: 'left',
                        color: '#777E90',
                        // backgroundColor: "#313A47",
                        // color: "white",
                        fontWeight: 'body',
                      }}
                      key={`${i}${j}`}
                    >
                      {column.render('Header')}
                      <span sx={{ alignItems: 'center', ml: 2 }}>
                        {column.isSorted ? (
                          column.isSortedDesc ? (
                            <Icon name="chevronDown" size={'12px'} />
                          ) : (
                            <Icon name="chevronUp" size={'12px'} />
                          )
                        ) : null}
                      </span>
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
                        transition: 'background 0.15s ease',
                        cursor: 'pointer',
                        '&:hover': {
                          bg: 'muted',
                        },
                        'td:first-of-type': {
                          borderTopLeftRadius: 'medium',
                          borderBottomLeftRadius: 'medium',
                        },
                        'td:last-of-type': {
                          borderTopRightRadius: 'medium',
                          borderBottomRightRadius: 'medium',
                        },
                      }}
                    >
                      {row.cells.map((cell, i) => (
                        <td
                          {...cell.getCellProps()}
                          sx={{
                            p: 3,
                            px: [3, 4, 6],
                          }}
                          key={i}
                        >
                          {cell.render('Cell')}
                        </td>
                      ))}
                    </tr>
                  </Link>
                );
              })}
            </tbody>
          </table>

          <Flex sx={{ mx: 3, mt: 4, justifyContent: ['center', 'space-between'] }}>
            {/* <Button onClick={() => gotoPage(0)} disabled={!canPreviousPage}>
              {"<<"}
            </Button>{" "} */}
            <div />
            <Box>
              <Button
                sx={{
                  backgroundColor: 'inherit',
                  color: 'text',
                  width: 'fit-content',
                  px: 3,
                  py: 1,
                  borderRadius: 'roundish',
                  '&:disabled': {
                    opacity: 0.5,
                    cursor: 'default',
                  },
                }}
                onClick={() => previousPage()}
                disabled={!canPreviousPage}
              >
                <Icon name="chevronLeft" size={['16px', '12px']} />
              </Button>{' '}
              <Button
                sx={{
                  backgroundColor: 'inherit',
                  color: 'text',
                  width: 'fit-content',
                  px: 3,
                  py: 1,
                  borderRadius: 'roundish',
                  '&:disabled': {
                    opacity: 0.5,
                    cursor: 'default',
                  },
                }}
                onClick={() => nextPage()}
                disabled={!canNextPage}
              >
                <Icon name="chevronRight" size={['16px', '12px']} />
              </Button>{' '}
              <Flex
                sx={{ display: 'inline-flex', alignItems: 'center', color: 'text', fontSize: ['18px', 2] }}
              >
                <span>
                  Page <strong>{pageIndex + 1} </strong>of <strong>{pageCount}</strong>{' '}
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
  return { paths: [{ params: { network: 'eth-mainnet' } }], fallback: 'blocking' };
}
