/** @jsx jsx */
import { Flex, Box, Text, IconButton, jsx } from 'theme-ui';
import { Fragment, useMemo, useState } from 'react';
import { useTable, useSortBy, useGroupBy, useExpanded } from 'react-table';
import {
  ListboxInput,
  ListboxOption,
  ListboxButton,
  ListboxPopover,
  ListboxList,
} from '@reach/listbox';
import { Inline } from 'raam';
import { format } from 'date-fns';
import Bignumber from 'bignumber.js';

import Zero from '../../types/zero';
import YieldCurve from './YieldCurve';
import theme from '../../lib/theme';
import Icon from '../Icon';

export function dateRange(values: string[]) {
  const dates = values.map((dateString) => new Date(dateString));
  let min = dates[0] || 0;
  let max = dates[0] || 0;

  dates.forEach((value) => {
    min = min.getTime() > value.getTime() ? value : min;
    max = max.getTime() < value.getTime() ? value : min;
  });
  return `${min.toLocaleDateString()} - ${max.toLocaleDateString()}`;
}

export function pctRange(zeros) {
  return (values: string[], aggValues) => {
    const nums: Bignumber[] = values.map(
      (value) => new Bignumber(value.replace('%', '').replace(',', ''))
    );
    let min = nums[0] || 0;
    let max = nums[0] || 0;

    nums.forEach((value) => {
      min = min.gt(value) ? value : min;
      max = max.lt(value) ? value : max;
    });

    return `${min.toFormat(2)}% - ${max.toFormat()}%`;
  };
}

function bigNumMedian(values: string[]) {
  const nums: Bignumber[] = values.map(
    (value) => new Bignumber(value.replace('$', '').replace(',', ''))
  );
  let min = nums[0] || 0;
  let max = nums[0] || 0;

  nums.forEach((value) => {
    min = min.gt(value) ? value : min;
    max = max.lt(value) ? value : max;
  });

  return min.plus(max).dividedBy(2).toFormat(2);
}

function assetNames(values: string[]) {
  const nums: Bignumber[] = values.map(
    (value) => new Bignumber(value.replace('$', '').replace(',', ''))
  );
  let min = nums[0] || 0;
  let max = nums[0] || 0;

  nums.forEach((value) => {
    min = min.gt(value) ? value : min;
    max = max.lt(value) ? value : max;
  });

  return min.plus(max).dividedBy(2).toFormat(2);
}

export default function Table({ data, onSelect, selectedZero, ...props }) {
  const columns = useMemo(
    () => [
      {
        Header: 'Asset',
        accessor: 'asset',
        aggregate: (values) => values,
        Aggregated: ({ value: assets }) => (
          <Box>
            {assets.slice(0, 4).map((asset, i) => (
              <Icon name={asset} size={'coinSmall'} sx={{ mr: 2 }} key={i} />
            ))}
          </Box>
        ),
      },
      {
        Header: 'Expiration',
        accessor: (d) => format(d.expiration, 'LLLL d, yyyy'),
        aggregate: dateRange,
      },
      {
        Header: 'APY',
        accessor: (d) => `${new Bignumber(d.apy).toFormat(2)}%`,
        aggregate: pctRange(data),
      },
      {
        Header: '+/- 2% Depth',
        accessor: (d) => `$${new Bignumber(d.twoPctDepth).toFormat(2)}`,
        aggregate: bigNumMedian,
        Aggregated: ({ value }) => `$${value} (median)`,
      },
    ],
    []
  );

  // TVL? Price?

  const {
    getTableProps,
    getTableBodyProps,
    headerGroups,
    rows,
    prepareRow,
    visibleColumns,
    state: { groupBy, expanded },
  } = useTable(
    {
      columns,
      data,
      initialState: {
        sortBy: [
          {
            id: 'asset',
            desc: false,
          },
        ],
        groupBy: ['asset'],
      },
    },
    useGroupBy,
    useSortBy,
    useExpanded
  );

  const [chartHoveredZero, setChartHoveredZero] = useState<null | Zero>(null);

  const assetHeader = headerGroups[0].headers.find(
    (header) => header.id === 'asset'
  );
  const expirationHeader = headerGroups[0].headers.find(
    (header) => header.id === 'Expiration'
  );

  // bool: is the table currently grouped by asset?
  const groupedByAsset = groupBy[0] === 'asset';
  // or expiration?
  const groupedByExpiration = groupBy[0] === 'Expiration';

  return (
    <>
      <Flex sx={{ justifyContent: 'flex-start', mb: 2 }}>
        <ListboxInput
          defaultValue="assetType"
          onChange={(value) => {
            if (value === 'assetType') {
              if (expirationHeader.isGrouped) expirationHeader.toggleGroupBy();
              if (!assetHeader.isGrouped) assetHeader.toggleGroupBy();
            }
            if (value === 'expiration') {
              if (assetHeader.isGrouped) assetHeader.toggleGroupBy();
              if (!expirationHeader.isGrouped) expirationHeader.toggleGroupBy();
            }
          }}
        >
          {({ value, valueLabel, isExpanded }) => (
            <>
              <ListboxButton
                arrow
                sx={{
                  py: 2,
                  px: 3,
                  borderRadius: 'medium',
                  color: 'primary',
                  borderColor: 'primary',
                  fontSize: 1,
                  fontWeight: 'bold',
                }}
              >
                <span
                  data-value={value}
                  sx={{
                    textTransform: 'uppercase',
                  }}
                >
                  Group By: {valueLabel}
                </span>
              </ListboxButton>
              <ListboxPopover>
                <ListboxList
                  sx={{
                    textTransform: 'uppercase',
                  }}
                >
                  <ListboxOption value="assetType">Asset Type</ListboxOption>
                  <ListboxOption value="expiration">Expiration</ListboxOption>
                </ListboxList>
              </ListboxPopover>
            </>
          )}
        </ListboxInput>
      </Flex>

      <table {...getTableProps()} sx={{ variant: 'table' }} {...props}>
        <thead>
          {headerGroups.map((headerGroup, i) => (
            <tr
              {...headerGroup.getHeaderGroupProps()}
              key={headerGroup.headers.map((header) => header.id).join('-')}
            >
              {headerGroup.headers.map((column) => (
                // Add the sorting props to control sorting. For this example
                // we can add them into the header props
                <th {...column.getHeaderProps()} key={i}></th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody {...getTableBodyProps()}>
          {rows.map((row, i) => {
            prepareRow(row);

            const selectedRow =
              row.original?.slug && selectedZero?.slug === row.original.slug;

            const chartHoveredRow =
              row.original?.slug &&
              chartHoveredZero?.slug === row.original.slug;

            const rowProps = row.getRowProps();
            delete rowProps.role;

            if (row.canExpand) {
              return (
                <Fragment {...rowProps} key={i}>
                  <tr
                    {...row.getToggleRowExpandedProps()}
                    sx={{
                      alignItems: 'center',
                      cursor: !row.isExpanded && 'pointer',
                      transition: 'background-color 0.15s',
                      '&:hover': {
                        backgroundColor: !row.isExpanded && 'highlight',
                      },
                      '&:active': {
                        backgroundColor: !row.isExpanded && 'highlightActive',
                      },
                    }}
                  >
                    {row.cells.map((cell, index) => {
                      let Cell = () => <div />;

                      if (cell.isGrouped) {
                        // If it's a grouped cell, add an expander and row count
                        Cell = () => (
                          <Flex sx={{ alignItems: 'center', fontSize: 4 }}>
                            <Icon
                              name={row.values.asset}
                              size={4}
                              sx={{ mr: 2 }}
                            />
                            {cell.render('Cell')} ({row.subRows.length})
                          </Flex>
                        );
                      } else if (cell.isAggregated && !row.isExpanded) {
                        Cell = () => (
                          <Flex sx={{ flexDirection: 'column' }}>
                            <Text
                              sx={{
                                mb: 2,
                                textTransform: 'uppercase',
                                fontSize: 1,
                              }}
                            >
                              {cell.column.Header}
                            </Text>
                            <Text sx={{ fontWeight: 'semiBold' }}>
                              {cell.render('Aggregated')}
                            </Text>
                          </Flex>
                        );
                      }

                      let borders = {};
                      if (index === 0) {
                        borders = {
                          ...borders,
                          borderBottomLeftRadius: `${theme.radii.medium}px !important`,
                          borderTopLeftRadius: `${theme.radii.medium}px !important`,
                        };
                      }
                      if (index === row.cells.length - 1) {
                        borders = {
                          ...borders,
                          borderBottomRightRadius: `${theme.radii.medium}px !important`,
                          borderTopRightRadius: `${theme.radii.medium}px !important`,
                        };
                      }

                      return (
                        <td
                          {...cell.getCellProps()}
                          style={{
                            background: cell.isGrouped
                              ? 'muted'
                              : cell.isAggregated
                              ? 'muted'
                              : undefined,
                          }}
                          sx={{
                            ...borders,
                            px: `${theme.sizes[3]}px !important`,
                            py: `${theme.sizes[4]}px !important`,
                          }}
                          key={index}
                        >
                          <Cell />
                        </td>
                      );
                    })}
                    <td>
                      <Box sx={{ color: 'muted', alignItems: 'center' }}>
                        {row.isExpanded ? (
                          <Icon
                            name={'chevron_down'}
                            size={4}
                            sx={{
                              opacity: '75%',
                            }}
                          />
                        ) : (
                          <Icon
                            name={'chevron_up'}
                            size={4}
                            sx={{
                              transform: 'rotate(90deg)',
                              opacity: '75%',
                            }}
                          />
                        )}
                      </Box>
                    </td>
                  </tr>

                  {row.isExpanded && row.values?.asset && groupedByAsset ? (
                    <tr>
                      <td />
                      <td colSpan={visibleColumns.length - 1} sx={{ p: 0 }}>
                        <Box sx={{ width: '85%' }}>
                          <h4>{row.values.asset} Yield Curve</h4>
                          <YieldCurve
                            mt={5}
                            mb={5}
                            ml={5}
                            mr={5}
                            onActiveZeroChange={setChartHoveredZero}
                            zeroAssetGroup={data.filter(
                              (zero) => zero.asset === row.values.asset
                            )}
                          />
                        </Box>
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              );
            }

            return (
              <Fragment {...rowProps} key={i}>
                <tr
                  sx={{
                    cursor: 'pointer',
                    backgroundColor:
                      (chartHoveredRow || selectedRow) && 'highlight',
                    fontWeight: selectedRow && 'bold',
                    transition: 'color 0.05s ease, font-weight 0.05s ease',
                    '&:hover': {
                      backgroundColor: 'highlight',
                    },
                    '&:active': {
                      backgroundColor: 'highlightActive',
                    },
                  }}
                  onClick={() => {
                    onSelect(row.original);
                  }}
                >
                  {row.cells.map((cell, index) => {
                    let Cell = () => <div />;

                    if (cell.isAggregated) {
                      Cell = () => cell.render('Aggregated');
                    } else if (!cell.isPlaceholder) {
                      Cell = () =>
                        index === 1 && groupedByExpiration ? ( // Otherwise, just render the regular cell // For cells with repeated values, render null
                          <Flex sx={{ flexDirection: 'column' }}>
                            <Text sx={{ mb: 2 }}>{cell.column.Header}</Text>
                            <Flex>
                              <Icon
                                name={row.values.asset}
                                size={'coinSmall'}
                                mr={2}
                              />
                              {cell.render('Cell')}
                            </Flex>
                          </Flex>
                        ) : (
                          <Flex sx={{ flexDirection: 'column' }}>
                            <Text
                              sx={{
                                mb: 2,
                                textTransform: 'uppercase',
                                fontSize: 1,
                              }}
                            >
                              {cell.column.Header}
                            </Text>
                            <Text sx={{ fontWeight: 'semiBold' }}>
                              {cell.render('Cell')}
                            </Text>
                          </Flex>
                        );
                    }

                    let borders = {};
                    if (index === 0) {
                      borders = {
                        ...borders,
                        borderBottomLeftRadius: `${theme.radii.medium}px !important`,
                        borderTopLeftRadius: `${theme.radii.medium}px !important`,
                      };
                    }
                    if (index === row.cells.length - 1) {
                      borders = {
                        ...borders,
                        borderBottomRightRadius: `${theme.radii.medium}px !important`,
                        borderTopRightRadius: `${theme.radii.medium}px !important`,
                      };
                    }

                    return (
                      <td
                        {...cell.getCellProps()}
                        style={{
                          background: cell.isGrouped
                            ? 'muted'
                            : cell.isAggregated
                            ? 'muted'
                            : undefined,
                        }}
                        sx={{
                          ...borders,
                          p: `${theme.sizes[3]}px !important`,
                        }}
                        key={index}
                      >
                        <Cell />
                      </td>
                    );
                  })}
                </tr>
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </>
  );
}
