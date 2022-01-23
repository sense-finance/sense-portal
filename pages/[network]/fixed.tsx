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
} from "theme-ui";
import Image from "next/image";
import Head from "next/head";
import { useTable, useSortBy, usePagination } from "react-table";
import { useHotkeys } from "react-hotkeys-hook";
import { useBreakpointIndex } from "@theme-ui/match-media";
import { Stack } from "raam";
import Skeleton from "react-loading-skeleton";
import Link from "next/link";
import { ListboxInput, ListboxButton, ListboxPopover, ListboxList, ListboxOption } from "@reach/listbox";
import BigNumber from "bignumber.js";

import { getTargetUnderlying, getTickerMetadata } from "@/lib/utils";
import { useFixedRates, useWalletBalances } from "@/lib/hooks";
import { fadeIn } from "@/lib/animation/keyframes";
import PrimaryLayout from "@/components/Layouts/Primary";
import Icon from "@/components/Icon";
import FixedDialog from "@/components/fixed/FixedDialog";
import TokenIcon from "@/components/TokenIcon";
import KeyboardKey from "@/components/KeyboardKey";
import Tooltip from "@/components/Tooltip";
import { getNetwork } from "@/lib/network";
import useAccountsStore from "@/stores/accounts";
import { FixedRate } from "@/types/models";

const PAGE_SIZE = 10;

const columns = [
  {
    Header: "Zeros",
    id: "target",
    accessor: "targetName",
    Cell: ({ value }) => (
      <Flex sx={{ alignItems: "center" }}>
        {value ? (
          <>
            <TokenIcon
              token={getTargetUnderlying(value) ?? value}
              protocol={getTickerMetadata(value)?.icon}
              scale={3}
              sx={{ mb: 1 }}
            />{" "}
            <Box sx={{ pl: 2 }}>
              <Link href={`/${getNetwork()}/rates/${value}`} passHref>
                <ThemeUILink
                  sx={{
                    variant: "links.nostyle",
                    color: "darkerPrimary",
                    display: "block",
                    cursor: "pointer",
                  }}
                >
                  {value}
                </ThemeUILink>
              </Link>
              <Text sx={{ fontSize: 1, color: "headerGray" }}>
                {getTickerMetadata(value)?.protocol ?? null}
              </Text>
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
    Header: "Yield Source",
    accessor: "targetName",
    id: "source",
    Cell: ({ value }) =>
      value ? <Text>{getTickerMetadata(value)?.yieldSource}</Text> : <Skeleton width={120} height={23} />,
    sortType: sortMaturity,
  },
  {
    Header: "Maturity",
    accessor: "series.maturity",
    Cell: ({ value }) =>
      value ? <Text>{value.format("MMM Do, YYYY")}</Text> : <Skeleton width={120} height={23} />,
    sortType: sortMaturity,
  },
  {
    Header: "Fixed APY",
    accessor: "impliedRate",
    sortType: sortRate,
    Cell: ({ value }) =>
      value ? <Text sx={{ fontSize: 4 }}>{value.toFormat(3)}%</Text> : <Skeleton width={100} height={34} />,
  },
  {
    Header: () => <div sx={{ textAlign: "center", cursor: "default" }}>Actions</div>,
    id: "actions",
    Cell: ({ row }) =>
      row.original.series !== undefined ? (
        <ActionsCell row={row} />
      ) : (
        <Flex sx={{ justifyContent: "center" }}>
          <Skeleton width={110} height={34} />
        </Flex>
      ),
  },
];

function sortMaturity(rowA: any, rowB: any, columnId: string | number) {
  return rowA.values[columnId].unix() - rowB.values[columnId].unix();
}

function sortRate(rowA: any, rowB: any, columnId: string | number) {
  if (!rowA.values[columnId]) return 0;
  return rowA.values[columnId].minus(rowB.values[columnId]).toNumber();
}

function ActionsCell({ row }): JSX.Element {
  const [isOpen, toggleIsOpen] = useReducer((prevIsOpen) => !prevIsOpen, false);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    toggleIsOpen();
  };

  return (
    <>
      <Button variant="primaryOutline" sx={{ px: 4, py: 1, m: "0 auto" }} onClick={handleClick}>
        Fix Rate
      </Button>
      {isOpen && <FixedDialog isOpen={isOpen} onDismiss={toggleIsOpen} rate={row.original} />}
    </>
  );
}

function Step({ number, children }): JSX.Element {
  return (
    <Flex
      sx={{
        fontFamily: "heading",
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <Flex
        sx={{
          flexShrink: 0,
          width: 4,
          height: 4,
          backgroundColor: "primary",
          borderRadius: "100%",
          color: "white",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        {number}
      </Flex>
      <Box sx={{ maxWidth: "18rem", pl: 2, fontWeight: 500, fontSize: 1 }}>{children}</Box>
    </Flex>
  );
}

function Divider(props: DividerProps): JSX.Element {
  return <ThemeUIDivider {...props} sx={{ borderColor: "primary", mx: 1, width: "5.1rem" }} />;
}

function getAPYRange(rates?: FixedRate[]): [BigNumber, BigNumber] {
  if (rates === undefined || rates.length === 0) return [new BigNumber(0), new BigNumber(0)];

  let min = rates[0];
  let max = rates[0];
  for (let i = 1; i < rates.length; i++) {
    if (rates[i].impliedRate.isLessThan(min.impliedRate)) min = rates[i];
    if (rates[i].impliedRate.isGreaterThan(max.impliedRate)) max = rates[i];
  }

  return [min.impliedRate, max.impliedRate];
}

export default function Fixed(): JSX.Element {
  const bpi = useBreakpointIndex();
  const { rates } = useFixedRates();

  const underlyings =
    rates?.map((r) => getTargetUnderlying(r.targetName))?.filter((u): u is string => !!u) ?? [];
  const underlyingSet = new Set(underlyings);
  const [underlyingFilter, setUnderlyingFilter] = useState("default");

  const account = useAccountsStore((state) => state.currentAccount);
  const { balances } = useWalletBalances(Array.from(underlyingSet), account?.address);

  const maturities = new Set(rates?.map((rate) => rate.series.maturity.format("MMM Do, YYYY")) ?? []);
  const [maturityFilter, setMaturityFilter] = useState("default");

  const rows = useMemo(() => {
    if (rates === undefined) return [...Array(PAGE_SIZE).keys()];

    const filteredByMaturity =
      maturityFilter === "default"
        ? rates
        : rates.filter((rate) => rate.series.maturity.format("MMM Do, YYYY") === maturityFilter);

    const filteredRates =
      underlyingFilter === "default"
        ? filteredByMaturity
        : filteredByMaturity.filter((rate) => getTargetUnderlying(rate.targetName) === underlyingFilter);

    return filteredRates;
  }, [rates, maturityFilter, underlyingFilter]);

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

  const [minAPY, maxAPY] = useMemo(
    () =>
      getAPYRange(rates?.filter((rate) => rate.series.maturity.format("MMM Do, YYYY") === maturityFilter)),
    [rates, maturityFilter]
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
              sx={{
                fontSize: ["2.8rem", "4.0rem", "4.8rem"],
                zIndex: 1,
                position: "relative",
                fontWeight: "body",
              }}
            >
              Fixed Rates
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
              Buy and hold Zeros until maturity to earn a fixed APY on an underlying asset
            </Heading>
          </Box>
          <Flex sx={{ justifyContent: "space-between", alignItems: "center" }}>
            <Step number="1">Filter the table below by preference.</Step>
            <Divider />
            <Step number="2">Click &quot;Fix Rate&quot; to lock up the position.</Step>
            <Divider />
            <Step number="3">Wait for maturity. The APY stops after maturity.</Step>
            <Divider />
            <Step number="4">
              Redeem your yield after maturity or sell early. See your positions in your
              <Link href={`/${getNetwork()}/portfolio`}>
                <a
                  sx={{
                    pl: 1,
                    color: "darkerPrimary",
                    "&:hover": {
                      color: "primary",
                      cursor: "pointer",
                    },
                  }}
                >
                  Portfolio
                </a>
              </Link>
              .
            </Step>
          </Flex>

          <Flex
            sx={{
              flexDirection: ["column", "row"],
              alignItems: "center",
              justifyContent: "center",
              width: "auto",
              mt: 4,
              mx: [4, 0],
            }}
          >
            <Flex sx={{ alignItems: "center", ml: 2 }}>
              <Text>Maturity</Text>
              <ListboxInput defaultValue={maturityFilter} onChange={setMaturityFilter}>
                <ListboxButton
                  arrow={
                    <Flex>
                      <Icon
                        name="chevronDown"
                        size={"1.2rem"}
                        sx={{
                          color: "text",
                          transition: "transform 0.2s",
                          '[aria-expanded="true"] &': { transform: "rotate(180deg)" },
                        }}
                      />
                    </Flex>
                  }
                  sx={{
                    border: "none",
                    cursor: "pointer",
                    color: maturityFilter === "default" ? "headerGray" : "darkerPrimary",
                    opacity: 0.75,
                  }}
                />
                <ListboxPopover sx={{ zIndex: 1 }}>
                  <ListboxList>
                    {maturities ? (
                      <>
                        <ListboxOption
                          value="default"
                          sx={{ color: "headerGray", opacity: 0.75, fontWeight: "body" }}
                        >
                          Select
                        </ListboxOption>
                        {Array.from(maturities).map((maturity) => (
                          <ListboxOption
                            value={maturity}
                            key={maturity}
                            label={`${maturity} (${minAPY.toFormat(2)}% - ${maxAPY.toFormat(2)}%)`}
                          >
                            {maturity}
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
              <ListboxInput defaultValue={underlyingFilter} onChange={(value) => setUnderlyingFilter(value)}>
                <ListboxButton
                  arrow={
                    <Flex>
                      <Icon
                        name="chevronDown"
                        size={"1.2rem"}
                        sx={{
                          color: "text",
                          transition: "transform 0.2s",
                          '[aria-expanded="true"] &': { transform: "rotate(180deg)" },
                        }}
                      />
                    </Flex>
                  }
                  sx={{
                    border: "none",
                    cursor: "pointer",
                    color: underlyingFilter === "default" ? "headerGray" : "darkerPrimary",
                    opacity: 0.75,
                  }}
                />
                <ListboxPopover
                  sx={{
                    p: 0,
                    zIndex: 1,
                    borderRadius: "medium",
                    border: "none",
                    boxShadow: "lightPrimary",
                  }}
                >
                  <ListboxList sx={{ width: "16rem" }}>
                    {underlyingSet ? (
                      <>
                        <ListboxOption
                          value="default"
                          sx={{ color: "headerGray", opacity: 0.75, fontWeight: "body", p: 2 }}
                        >
                          Select
                        </ListboxOption>
                        {Array.from(underlyingSet).map((underlying) => (
                          <ListboxOption value={underlying} label={underlying} key={underlying} sx={{ p: 2 }}>
                            <Flex sx={{ alignItems: "center", justifyContent: "space-between" }}>
                              <Flex sx={{ alignItems: "center" }}>
                                <TokenIcon token={underlying} scale={2} />
                                <Text sx={{ pl: 2, fontSize: 2, fontWeight: "body" }}>{underlying}</Text>
                              </Flex>
                              <Text>{balances?.[underlying].toFormat(3) ?? <Skeleton />}</Text>
                            </Flex>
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
                        pointerEvents: rates === undefined ? "none" : "auto",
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
