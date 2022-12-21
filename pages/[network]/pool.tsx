/** @jsxImportSource theme-ui */
import { useMemo, PropsWithChildren, useReducer } from "react";
import {
  Box,
  Text,
  Button,
  Flex,
  Heading,
  Card,
  Divider as ThemeUIDivider,
  DividerProps,
  Switch,
  Label,
  Link as ThemeUILink,
} from "theme-ui";
import Head from "next/head";
import { useTable, useSortBy, usePagination } from "react-table";
import { useHotkeys } from "react-hotkeys-hook";
import { useBreakpointIndex } from "@theme-ui/match-media";
import Link from "next/link";
import { Stack } from "raam";
import Skeleton from "react-loading-skeleton";
import { motion, AnimatePresence } from "framer-motion";

import { usePools } from "@/lib/hooks";
import { bigNumberKFormat, formatExtremeNumber, sortMaturity } from "@/lib/utils";
import PrimaryLayout from "@/components/Layouts/Primary";
import Icon from "@/components/Icon";
import Hero from "@/components/Hero";
import { AutoRollerDropdown, HighlightData, PoolDropdown } from "@/components/portfolio/Shared";
import { default as CustomStep, StepProps } from "@/components/Step";
import KeyboardKey from "@/components/KeyboardKey";
import Tooltip from "@/components/Tooltip";
import WithTooltip from "@/components/WithTooltip";
import { SpaceName } from "@/components/pool/Shared";
import { getNetwork } from "@/lib/network";
import useStickyState from "@/lib/hooks/useStickyState";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { MATURITY_FORMAT, SHOW_POOL_STEPS_KEY } from "@/lib/constants";
import { isOnCooldown } from "@/lib/api/chain";
import { AutoRoller } from "@/types/models";

const DEFAULT_SORT_BY_CONFIG = [{ id: "apy", desc: true }];
const PAGE_SIZE = 12;
const PENDING_ROWS = [...Array(PAGE_SIZE).keys()];

function Step(props: PropsWithChildren<StepProps>): JSX.Element {
  return <CustomStep maxWidth="28rem" {...props} />;
}

function Divider(props: DividerProps): JSX.Element {
  return (
    <ThemeUIDivider {...props} aria-hidden="true" sx={{ borderColor: "primary", mx: 1, width: "5.1rem" }} />
  );
}

function sortBN(rowA: any, rowB: any, columnId: string | number) {
  const valA = rowA.values[columnId];
  const valB = rowB.values[columnId];
  if (!valA) return -1;
  if (!valB) return 1;
  return valA.isGreaterThan(valB) ? 1 : -1;
}

const columns = [
  {
    Header: () => (
      <WithTooltip content="A Space is an AMM pool for Principal Token & yield-bearing asset liquidity. All Principal & Yield Token trading goes through a Space, there's a unique Space for each maturity/series.">
        Space
      </WithTooltip>
    ),
    id: "space",
    accessor: "series",
    Cell: ({ value, row }) =>
      value ? (
        <Flex sx={{ alignItems: "center" }}>
          <SpaceName targetName={value.targetName} />
          {row.original.autoRoller && (
            <Tooltip flex content="Rolling Liquidity Vault (RLV)" side="top" sx={{ px: 3, py: 2 }}>
              <Icon
                data-testid="auto-roller-icon"
                name="auto-roller"
                size="2.8rem"
                sx={{ ml: 2, color: "text" }}
              />
            </Tooltip>
          )}
        </Flex>
      ) : (
        <Flex sx={{ alignItems: "center" }}>
          <Skeleton width={33} height={33} circle />
          <Skeleton width={90} sx={{ ml: 3 }} />
        </Flex>
      ),
  },
  {
    Header: "TVL",
    accessor: "tvl",
    Cell: ({ value }) =>
      value === null ? (
        "N/A"
      ) : value ? (
        <Text sx={{ fontWeight: "normal" }}>${bigNumberKFormat(value)}</Text>
      ) : (
        <Skeleton width={80} />
      ),
    sortType: sortBN,
  },
  {
    Header: () => (
      <WithTooltip
        sx={{ maxWidth: "40rem" }}
        content={
          <>
            For <b>Space Pools</b>, the APY is the weighted average of the Target APY, PT fixed rate, and
            estimated swap fees.
            <br />
            For <b>RLVs</b>, the APY = Space Pool APY + yield from YTs, held in the RLV.
          </>
        }
      >
        APY
      </WithTooltip>
    ),
    accessor: "apy",
    sortType: sortBN,
    Cell: ({ value }) =>
      value === null ? (
        "N/A"
      ) : value ? (
        <Text sx={{ fontWeight: "normal" }}>{formatExtremeNumber(value)}%</Text>
      ) : (
        <Skeleton width={80} />
      ),
  },
  {
    Header: () => (
      <WithTooltip content="Maturity is the date (00:00 UTC) that Spaces' Principal Tokens mature, after which Space LPs can exit their liquidity position with principal protection in underlying terms.">
        Maturity
      </WithTooltip>
    ),
    accessor: "series",
    sortType: sortMaturity,
    Cell: ({ value: series, row }) => {
      if (!series) return <Skeleton width={120} height={23} />;

      const { autoRoller }: { autoRoller: AutoRoller } = row.original;
      const isCooldown = isOnCooldown(series);
      const date = isCooldown ? autoRoller.lastSettle?.add(autoRoller.cooldown) : series.maturity;
      return (
        <HighlightData
          body={<Text sx={{ fontWeight: "normal" }}>{date.format(MATURITY_FORMAT)}</Text>}
          info={
            <div>
              <Text
                sx={{
                  display: "inline-block",
                  mt: -1,
                  mb: 1,
                  color: "neutral",
                  fontSize: 1,
                  fontWeight: "body",
                }}
              >
                {isCooldown && "Cooldown: "}
                {date.fromNow()}
              </Text>
            </div>
          }
        />
      );
    },
  },
  {
    Header: () => <div sx={{ textAlign: "center", cursor: "default" }}>Actions</div>,
    id: "actions",
    disableSortBy: true,
    Cell: ({ row }) =>
      row.original.poolId !== undefined ? (
        row.original.autoRoller ? (
          <AutoRollerDropdown
            pool={row.original}
            series={row.original.series}
            sx={{ width: "fit-content", mx: "auto" }}
          />
        ) : (
          <PoolDropdown
            pool={row.original}
            series={row.original.series}
            sx={{ width: "fit-content", mx: "auto" }}
          />
        )
      ) : (
        <div sx={{ width: "14rem", m: "0 auto" }}>
          <Skeleton width={160} height={34} />
        </div>
      ),
  },
];

export default function Pool(): JSX.Element {
  const bpi = useBreakpointIndex();
  const { pools } = usePools();
  const [showSteps, setShowSteps] = useStickyState(true, SHOW_POOL_STEPS_KEY);
  const [onlyAutoRollers, toggleOnlyAutoRollers] = useReducer((prev) => !prev, false);

  function handleStepsToggle() {
    setShowSteps(!showSteps);
  }

  const rows = useMemo(() => {
    if (pools === undefined) return PENDING_ROWS;

    return onlyAutoRollers ? pools.filter((p) => p.autoRoller) : pools;
  }, [onlyAutoRollers, pools]);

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
    <ErrorBoundary>
      <PrimaryLayout showFooter={false} showHeader={false}>
        <Head>
          <title>Pool Overview</title>
        </Head>
        <Hero rotation={180} sx={{ background: (theme) => theme?.colors?.poolBannerBackground }} />

        <Flex sx={{ mb: 8, pt: 5, zIndex: 1, justifyContent: "center" }}>
          <Card variant="cards.page">
            <Flex sx={{ justifyContent: "space-between", alignItems: "center" }}>
              <Box sx={{ pt: 3 }}>
                <Heading
                  as="h1"
                  sx={{ fontSize: ["2.8rem", "4.0rem", "4.8rem"], fontWeight: "body", lineHeight: 1 }}
                >
                  Overview of Active Spaces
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
                  Boost variable yields with trading fees. <br />
                  Provide liquidity to the Space AMM. <br />
                  Exit anytime.
                </Text>
                <ThemeUILink
                  href="https://docs.sense.finance/docs/use-cases/#providing-liquidity"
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
              {!onlyAutoRollers && (
                <Flex sx={{ alignItems: "center" }}>
                  <div>
                    <Switch
                      id="show-steps"
                      variant="small"
                      checked={showSteps}
                      onChange={handleStepsToggle}
                    />
                  </div>
                  <Label htmlFor="show-steps" sx={{ fontSize: 1 }}>
                    Steps
                  </Label>
                </Flex>
              )}
            </Flex>
            <AnimatePresence>
              {showSteps && !onlyAutoRollers && (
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
                  <Step number="1">
                    Click &quot;Manage&quot; to open an LP position, add liquidity to a Space pool, and earn a
                    variable APY in the underlying token.
                  </Step>
                  <Divider />
                  <Step number="2">
                    Wait for maturity or withdraw early. See your Space LP shares in your{" "}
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
                  <Step number="3">
                    At or after maturity, return to your{" "}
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
                    and withdraw or migrate liquidity to a new Space pool.
                  </Step>
                </motion.div>
              )}
            </AnimatePresence>
            <Flex
              sx={{
                flexDirection: ["column", "row"],
                alignItems: "center",
                width: "auto",
                mt: [3, 5],
                mx: [4, 0],
              }}
            >
              <Flex sx={{ alignItems: "center", justifyContent: "center" }}>
                <Label htmlFor="only-auto-rollers" sx={{ fontSize: 2, flex: 1, mr: 2 }}>
                  Rolling Liquidity
                </Label>
                <div>
                  <Switch
                    id="only-auto-rollers"
                    data-testid="only-auto-rollers-checkbox"
                    disabled={pools === undefined}
                    checked={onlyAutoRollers}
                    onChange={toggleOnlyAutoRollers}
                  />
                </div>
              </Flex>
            </Flex>
            <ErrorBoundary>
              <table
                {...table.getTableProps()}
                sx={{ width: "100%", borderSpacing: 0, borderCollapse: "separate", mt: 5 }}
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
                  {table.page.map((row: any, i: number) => {
                    table.prepareRow(row);

                    return (
                      <tr
                        {...row.getRowProps()}
                        key={row.original.poolId ?? i}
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
                              pl: cidx === 0 ? [3, 3, 3, 4] : 0,
                              minWidth: "16rem",
                              overflow: "hidden",
                            }}
                            key={`${row.original.poolId}-${cidx}`}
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

            {rows.length === 0 ? (
              <Box sx={{ p: 4, textAlign: "center", color: "highlightNeutral" }}>
                There are no active spaces
              </Box>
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
