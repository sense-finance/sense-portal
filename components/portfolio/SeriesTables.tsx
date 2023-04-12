/** @jsxImportSource theme-ui */
import { useMemo, useState } from "react";
import { useTable, useSortBy } from "react-table";
import { Spinner, Text, Flex, Link } from "theme-ui";
import Skeleton from "react-loading-skeleton";

import { PortfolioSeries } from "@/types/models";
import { dayjs } from "@/lib/dayjs";

import {
  bigNumberKFormat,
  getTargetUnderlying,
  getTickerMetadata,
  sortBN,
  sortMaturity,
  formatAddress,
  getEtherscanLink,
  formatTargetSymbol,
} from "@/lib/utils";
import Icon from "@/components/Icon";
import TokenIcon from "@/components/TokenIcon";
import AdapterInfo from "@/components/AdapterInfo";
import WithTooltip from "@/components/WithTooltip";
import * as Radio from "@/components/RadioGroup";
import { MaturityCell } from "./PositionTableColumns";
import { getRatesDetailPath } from "@/lib/router";
import { DEPRECATED_ADAPTERS } from "@/lib/constants";
import { getNetwork } from "@/lib/network";
import { FullValueTooltip, HighlightData } from "./Shared";
import ExternalLink from "@/components/ExternalLink";
import Button from "@/components/Button";
import * as Dialog from "@/components/Dialog";
import SettleSeriesDialog from "./SettleSeriesDialog";

const adapterColumn = {
  Header: "Adapter",
  Cell: ({ row }) => {
    const { targetName, adapter } = row.original;
    if (!targetName) return <Skeleton width={110} height={34} />;
    const isDeprecatedAdapter = DEPRECATED_ADAPTERS.includes(adapter.toLowerCase());

    return (
      <div>
        <Flex sx={{ alignItems: "center" }}>
          <TokenIcon
            token={getTargetUnderlying(targetName) ?? targetName}
            protocol={getTickerMetadata(targetName)?.icon}
            scale={3.2}
            sx={{ mr: 3 }}
          />
          <Link variant="links.nostyle" href={getRatesDetailPath(targetName)}>
            <AdapterInfo
              targetName={formatTargetSymbol(targetName)}
              number={row.original.adapterMeta.number}
              verified={row.original.adapterMeta.verified}
            />
          </Link>
        </Flex>
        {isDeprecatedAdapter && (
          <Text
            sx={{
              display: "inline-block",
              color: "warning",
              fontSize: 0,
              fontWeight: 600,
            }}
          >
            Deprecated
          </Text>
        )}
      </div>
    );
  },
};

const maturityColumn = {
  Header: "Maturity",
  accessor: "maturity",
  sortType: sortMaturity,
  Cell: ({ value, row }) => (
    <MaturityCell maturity={value} targetName={row.original.targetName} kind="series" />
  ),
};

const stakeColumn = {
  Header: () => {
    return (
      <WithTooltip content="The amount staked when this series was sponsored. It is rewarded to whomever settles the series.">
        Stake
      </WithTooltip>
    );
  },
  id: "stakeSize",
  accessor: "adapterMeta.stakeSize",
  sortType: sortBN,
  Cell: ({ value, row }) => {
    return value ? (
      <Text sx={{ fontWeight: "bold" }}>
        {value.toFormat(3)} {row.original.adapterMeta.stakeSymbol}
      </Text>
    ) : (
      <Skeleton width={110} height={34} />
    );
  },
};

const feesColumn = {
  Header: () => {
    return (
      <WithTooltip content="The total fees collected from issued PTs and YTs. It is rewarded to whomever settles the series.">
        Fees
      </WithTooltip>
    );
  },
  id: "fees",
  accessor: "reward",
  sortType: sortBN,
  Cell: ({ value, row }) => {
    return value ? (
      <HighlightData
        body={
          <FullValueTooltip value={value}>
            <Text sx={{ fontWeight: "bold" }}>
              {value.toFormat(4)} {formatTargetSymbol(row.original.targetName)}
            </Text>
          </FullValueTooltip>
        }
        info={
          <Text sx={{ fontWeight: "bold", fontSize: 1, color: "neutral" }}>
            ${bigNumberKFormat(value.times(row.original.targetPrice))} USD
          </Text>
        }
      />
    ) : (
      <Skeleton width={110} height={34} />
    );
  },
};

const tvlColumn = {
  Header: () => {
    return (
      <WithTooltip content="The Total Value Locked in the adapter. This is calculated across all series.">
        TVL
      </WithTooltip>
    );
  },
  id: "tvl",
  accessor: "adapterBalance",
  sortType: sortBN,
  Cell: ({ value, row }) => {
    return value ? (
      <HighlightData
        body={
          <FullValueTooltip value={value}>
            <Text sx={{ fontWeight: "bold", pb: 2 }}>
              {value.toFormat(4)} {formatTargetSymbol(row.original.targetName)}
            </Text>
          </FullValueTooltip>
        }
        info={
          <Text sx={{ fontWeight: "bold", fontSize: 1, color: "neutral" }}>
            ${bigNumberKFormat(value.times(row.original.targetPrice))} USD
          </Text>
        }
      />
    ) : (
      <Skeleton width={110} height={34} />
    );
  },
};

const settlerColumn = {
  Header: "Settler",
  id: "settler",
  accessor: "settler",
  Cell: ({ value }) => {
    return value ? (
      <ExternalLink href={getEtherscanLink(getNetwork(), value, "address")}>
        {formatAddress(value)}
      </ExternalLink>
    ) : (
      <Skeleton width={110} height={34} />
    );
  },
};

const settleColumn = {
  Header: "Action",
  id: "action",
  Cell: ({ row }) => {
    const [isOpen, setIsOpen] = useState(false);
    const isMature = row.original.maturity.isBefore();
    return (
      <div>
        <Button variant={isMature ? "primary" : "primaryOutline"} onClick={() => setIsOpen(true)}>
          Settle
        </Button>
        <Dialog.Root open={isOpen} onOpenChange={setIsOpen}>
          {isOpen && <SettleSeriesDialog series={row.original} />}
        </Dialog.Root>
      </div>
    );
  },
};

const activeColumns = [adapterColumn, maturityColumn, stakeColumn, feesColumn, tvlColumn, settleColumn];
const settledColumns = [
  adapterColumn,
  maturityColumn,
  {
    ...stakeColumn,
    Header: () => {
      return (
        <WithTooltip content="The amount staked when this series was sponsored. It was rewarded to the series settler.">
          Stake
        </WithTooltip>
      );
    },
  },
  {
    ...feesColumn,
    Header: () => {
      return (
        <WithTooltip content="The total fees collected from issued PTs and YTs. It was rewarded to the series settler.">
          Fees Rewarded
        </WithTooltip>
      );
    },
  },
  tvlColumn,
  settlerColumn,
];

interface SeriesTableProps {
  activeSeries?: PortfolioSeries[];
  settledSeries?: PortfolioSeries[];
}

const DEFAULT_ROWS = [];

export default function SeriesTable({ activeSeries, settledSeries }: SeriesTableProps): JSX.Element | null {
  const [selected, setSelected] = useState<"active" | "settled">("active");
  const handleSelectedChanged = (newState) => setSelected(newState);
  const rows = useMemo(() => {
    if (!activeSeries || !settledSeries) return DEFAULT_ROWS;
    return selected === "active" ? activeSeries : settledSeries;
  }, [activeSeries, settledSeries, selected]);
  const columns = useMemo(() => {
    return selected === "active" ? activeColumns : settledColumns;
  }, [selected]);
  const table = useTable(
    {
      columns,
      data: rows,
      initialState: {},
    },
    useSortBy
  );

  if (!activeSeries && !settledSeries) {
    return <Spinner />;
  }

  return (
    <div>
      <Flex>
        <Radio.Root
          value={selected}
          onValueChange={handleSelectedChanged}
          defaultValue={"active"}
          aria-label="select active or settled series"
          sx={{ variant: "tab.group", borderBottom: "none" }}
        >
          <Radio.Item value="active" selected={selected === "active"}>
            Active Series ({activeSeries?.length ?? 0})
          </Radio.Item>
          <Radio.Item value="settled" selected={selected === "settled"}>
            Settled Series ({settledSeries?.length ?? 0})
          </Radio.Item>
        </Radio.Root>
      </Flex>
      {rows.length > 0 ? (
        <table
          {...table.getTableProps()}
          sx={{ width: "100%", borderSpacing: 0, borderCollapse: "separate", my: 4 }}
        >
          <thead>
            {table.headerGroups.map((headerGroup: any, i: number) => (
              <tr {...headerGroup.getHeaderGroupProps()} key={i}>
                {headerGroup.headers.map((column: any) => (
                  <th
                    {...column.getHeaderProps(column.getSortByToggleProps())}
                    sx={{
                      pl: [1, 2, 3],
                      pr: [1, 2, 3],
                      "&:first-of-type": {
                        pl: 0,
                      },
                      "&:last-of-type": {
                        pr: 0,
                      },
                      pb: 4,
                      textAlign: "left",
                      cursor: "default",
                    }}
                    key={column.Header}
                  >
                    <Text
                      variant="caps"
                      sx={{
                        display: "inline-flex",
                        color: "neutral",
                        cursor: column.canSort ? "pointer" : "default",
                      }}
                    >
                      {column.render("Header")}
                      {column.isSorted ? (
                        <Flex sx={{ alignItems: "center", ml: 2 }}>
                          {column.isSortedDesc ? (
                            <Icon name="chevronDown" size={"1.2rem"} />
                          ) : (
                            <Icon name="chevronUp" size={"1.2rem"} />
                          )}
                        </Flex>
                      ) : null}
                    </Text>
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody {...table.getTableBodyProps()}>
            {table.rows.map((row: any) => {
              table.prepareRow(row);
              const isMatured = row.original.maturity.isBefore();

              return (
                <tr
                  {...row.getRowProps()}
                  key={`${row.original.adapter}-${row.original.maturity}`}
                  data-matured={isMatured}
                  sx={{
                    "&[data-matured=true]": {
                      backgroundColor: "backgroundHighlight",
                    },
                  }}
                >
                  {row.cells.map((cell: any, i: number) => (
                    <td
                      {...cell.getCellProps()}
                      sx={{
                        "&:first-of-type": {
                          borderTopLeftRadius: "medium",
                          borderTopRightRadius: "medium",
                        },
                        "&:last-of-type": {
                          borderTopRightRadius: "medium",
                          borderBottomRightRadius: "medium",
                        },
                        py: 3,
                        px: [1, 2, 3],
                        whiteSpace: "nowrap",
                      }}
                      key={`${row.original.adapter}-${row.original.maturity}-${i}`}
                    >
                      {cell.render("Cell")}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <Flex
          sx={{
            flexDirection: "column",
            textAlign: "center",
            maxWidth: "68rem",
            width: "100%",
            mx: "auto",
            my: 8,
          }}
        >
          <Text sx={{ fontSize: 3 }}>
            You don&apos;t have any <span sx={{ textTransform: "capitalize" }}>{selected}</span> Series
          </Text>
          <Text sx={{ fontSize: 2, color: "mutedNeutral", mt: 3 }}>
            {selected === "active"
              ? "Series are sponsored using adapters. You'll have a grace period to settle any series you sponsor, allowing you to re-claim your stake and receive settlement rewards."
              : "Once a series has matured, you'll be able to settle your series from the Portfolio. Check back at series maturity to re-claim your stake and receive settlement rewards."}
          </Text>
          {selected === "active" && (
            <Flex sx={{ justifyContent: "center", alignItems: "center", mt: 6 }}>
              <Link href={`/${getNetwork()}/adapters`}>
                <Button>See available Adapters</Button>
              </Link>
            </Flex>
          )}
        </Flex>
      )}
    </div>
  );
}
