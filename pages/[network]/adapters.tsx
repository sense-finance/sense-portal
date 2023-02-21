/** @jsxImportSource theme-ui */
import { useMemo, useReducer } from "react";
import { Text, Heading, Flex, Card, Box } from "theme-ui";
import { useTable, useSortBy, usePagination } from "react-table";

import PrimaryLayout from "@/components/Layouts/Primary";
import { ErrorBoundary, ErrorFallback } from "@/components/ErrorBoundary";
import { useAdapters } from "@/lib/hooks/chain";
import Skeleton from "react-loading-skeleton";
import AdapterInfo from "@/components/AdapterInfo";
import TokenIcon from "@/components/TokenIcon";
import {
  formatTargetSymbol,
  getEtherscanLink,
  getTargetUnderlying,
  getTickerMetadata,
  sortBN,
  timeTil,
} from "@/lib/utils";
import Icon from "@/components/Icon";
import { getNetwork } from "@/lib/network";
import Button from "@/components/Button";
import AddAdapterDialog from "@/components/adapters/AddAdapterDialog";
import SponsorSeriesDialog from "@/components/adapters/SponsorSeriesDialog";
import * as Dialog from "@/components/Dialog";
import { AdapterMeta, AdapterMode } from "@/types/models";
import Pagination from "@/components/Pagination";
import RollSeriesDialog from "@/components/adapters/RollSeriesDialog";
import { getRLVKind } from "@/lib/api/chain";
import next from "next";
import { dayjs } from "@/lib/dayjs";

const DEFAULT_SORT_BY_CONFIG = [{ id: "adapter", desc: true }];
const PAGE_SIZE = 12;

const columns = [
  {
    Header: "Adapter",
    id: "adapter",
    accessor: "number",
    Cell: ({ row }) => {
      const { targetName } = row.original;
      return typeof row.original === "object" ? (
        <Flex sx={{ alignItems: "center" }}>
          <TokenIcon
            token={getTargetUnderlying(targetName) ?? targetName}
            protocol={getTickerMetadata(targetName)?.icon}
            assetType={getTickerMetadata(targetName)?.extraIcon}
            scale={3.2}
            sx={{ mr: 3 }}
          />
          <a
            sx={{ variant: "links.nostyle" }}
            href={getEtherscanLink(getNetwork(), row.original.id, "address")}
            target="_blank"
            rel="noreferrer"
          >
            <AdapterInfo
              targetName={formatTargetSymbol(targetName)}
              number={row.original.number}
              verified={row.original.verified}
            />
          </a>
          {row.original.rlvs.length > 0 && <Icon name="rlv" sx={{ ml: 2 }} />}
        </Flex>
      ) : (
        <Skeleton width={110} height={34} />
      );
    },
  },
  {
    Header: "Mode",
    id: "mode",
    accessor: "mode",
    Cell: ({ value: mode, row }) => {
      if (mode === undefined) return <Skeleton width={110} height={34} />;
      const rlvs = row.original.rlvs;
      const adapterMode = mode === AdapterMode.Monthly ? "Monthly" : "Weekly";
      const period = rlvs.length > 0 ? getRLVKind(rlvs[rlvs.length - 1].targetDurationMonths) : adapterMode;

      return <Text sx={{ fontWeight: "bold", textTransform: "capitalize" }}>{period}</Text>;
    },
  },
  {
    Header: "Stake",
    id: "stakeSize",
    accessor: "stakeSize",
    sortType: sortBN,
    Cell: ({ value, row }) => {
      return value ? (
        <Text sx={{ fontWeight: "bold" }}>
          {value.toFormat(3)} {row.original.stakeSymbol}
        </Text>
      ) : (
        <Skeleton width={110} height={34} />
      );
    },
  },
  {
    Header: "Issuance Fee",
    id: "issuanceFee",
    accessor: "issuanceFee",
    sortType: sortBN,
    Cell: ({ value }) => {
      return value ? (
        <Text sx={{ fontWeight: "bold" }}>{value.toFormat(2)}%</Text>
      ) : (
        <Skeleton width={110} height={34} />
      );
    },
  },
  {
    Header: "Action",
    id: "action",
    accessor: "id",
    disableSortBy: true,
    Cell: ({ value, row }) => {
      const [open, setOpen] = useReducer((prevIsOpen) => !prevIsOpen, false);

      if (!value) return <Skeleton width={110} height={34} />;

      const adapter: AdapterMeta = row.original;
      const rlv = adapter.rlvs[0]; // should always exist, since we filter for it
      const seriesMaturity = rlv.pool?.series.maturity;
      const now = dayjs();
      const nextRollDate = rlv.lastSettle?.add(rlv.cooldown);
      const buttonText =
        seriesMaturity && now.isBefore(seriesMaturity)
          ? `Series matures in ${timeTil(now, seriesMaturity)}`
          : seriesMaturity &&
            now.isAfter(seriesMaturity) &&
            (rlv.lastSettle === null || rlv.lastSettle.isBefore(seriesMaturity))
          ? "Awaiting settlement"
          : nextRollDate && now.isBefore(nextRollDate.add(rlv.cooldown))
          ? `Roll in ${timeTil(now, nextRollDate)}`
          : "Roll Series";

      return (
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
              {buttonText}
            </Button>
          }
        >
          {open ? <RollSeriesDialog selectedAdapter={row.original} /> : null}
        </Dialog.Root>
      );
    },
  },
];

export default function Adapters(): JSX.Element {
  const [open, setOpen] = useReducer((prevIsOpen) => !prevIsOpen, false);
  const { adapters, error: adaptersError, mutate: mutateAdapters } = useAdapters();
  const rows = useMemo(() => {
    return adapters ?? [...Array(PAGE_SIZE).keys()];
  }, [adapters]);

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

  return (
    <ErrorBoundary>
      <PrimaryLayout>
        <Flex sx={{ mb: 8, pt: 5, zIndex: 1, justifyContent: "center" }}>
          <Card variant="cards.page">
            <Box sx={{ pt: 3 }}>
              <Heading
                as="h1"
                sx={{ fontSize: ["2.8rem", "4.0rem", "4.8rem"], fontWeight: "body", lineHeight: 1 }}
              >
                Adapters
              </Heading>
              <Flex sx={{ justifyContent: "space-between", alignItems: "center" }}>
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
                  View all adapters on Sense. <br />
                  Deploy new adapters. <br />
                </Text>

                <Dialog.Root
                  open={open}
                  onOpenChange={setOpen}
                  trigger={<Button variant="primaryOutline">Deploy New Adapter</Button>}
                >
                  {open && <AddAdapterDialog />}
                </Dialog.Root>
              </Flex>
            </Box>

            {adaptersError ? (
              <ErrorFallback
                error={adaptersError}
                resetErrorBoundary={() => mutateAdapters()}
              ></ErrorFallback>
            ) : (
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
                            key={`${row.original.number}-${cidx}`}
                          >
                            {cell.render("Cell")}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
            <Pagination
              canNextPage={table.canNextPage}
              canPreviousPage={table.canPreviousPage}
              page={table.state.pageIndex}
              pageCount={table.pageCount}
              onNextPage={table.nextPage}
              onPreviousPage={table.previousPage}
            />
          </Card>
        </Flex>
      </PrimaryLayout>
    </ErrorBoundary>
  );
}
