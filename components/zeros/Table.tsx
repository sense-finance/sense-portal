/** @jsx jsx */
import { Flex, Box, jsx } from 'theme-ui';
import { Fragment, useMemo, useState } from 'react';
import { useTable, useSortBy, useGroupBy, useExpanded } from 'react-table';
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
  console.log(zeros, 'zeros');
  return (values: string[], aggValues) => {
    console.log(aggValues, 'aggValues');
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

export default function Table({
  data,
  onSelect,
  setScrollPosition,
  selectedZero,
  ...props
}) {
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
      <Flex sx={{ justifyContent: 'space-evenly', mb: 4 }}>
        <span
          title={'Toggle sortBy'}
          onClick={() => {
            if (expirationHeader.isGrouped) expirationHeader.toggleGroupBy();
            assetHeader.toggleGroupBy();
          }}
          sx={{
            cursor: 'pointer',
            textTransform: 'uppercase',
            p: 2,
            fontSize: 2,
            fontWeight: 'bold',
            borderRadius: 'small',
            color: assetHeader.isGrouped ? 'background' : 'text',
            backgroundColor: assetHeader.isGrouped ? 'accent' : 'background',
            '&:hover': {
              backgroundColor: assetHeader.isGrouped ? undefined : 'highlight',
            },
          }}
        >
          group by asset
        </span>

        <span
          title={'Toggle sortBy'}
          onClick={() => {
            if (assetHeader.isGrouped) assetHeader.toggleGroupBy();
            expirationHeader.toggleGroupBy();
          }}
          sx={{
            cursor: 'pointer',
            textTransform: 'uppercase',
            p: 2,
            fontSize: 2,
            fontWeight: 'bold',
            borderRadius: 'small',
            color: expirationHeader.isGrouped ? 'background' : 'text',
            backgroundColor: expirationHeader.isGrouped
              ? 'accent'
              : 'background',
            // @ts-ignore
            '&:hover': {
              backgroundColor: !expirationHeader.isGrouped && 'highlight',
            },
          }}
        >
          group by expiration
        </span>
      </Flex>

      <table {...getTableProps()} sx={{ variant: 'table' }} {...props}>
        <thead>
          {headerGroups.map((headerGroup, i) => (
            <tr {...headerGroup.getHeaderGroupProps()} key={i}>
              {headerGroup.headers.map((column) => (
                // Add the sorting props to control sorting. For this example
                // we can add them into the header props
                <th
                  {...column.getHeaderProps(column.getSortByToggleProps())}
                  sx={{ p: `${theme.sizes[3]}px !important` }}
                  key={i}
                >
                  <Inline gap={2}>
                    {column.render('Header')}
                    {/* Add a sort direction indicator */}
                    <Flex>
                      {column.isSorted ? (
                        column.isSortedDesc ? (
                          <Icon name={'chevron_up'} />
                        ) : (
                          <Icon name={'chevron_down'} />
                        )
                      ) : (
                        ''
                      )}
                    </Flex>
                  </Inline>
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody {...getTableBodyProps()}>
          {rows.map((row, i) => {
            prepareRow(row);

            const highlightRow =
              row.original?.slug &&
              (selectedZero?.slug === row.original.slug ||
                chartHoveredZero?.slug === row.original.slug);

            return (
              <Fragment {...row.getRowProps()} key={i}>
                <tr
                  sx={{
                    // @ts-ignore
                    cursor: !row.canExpand && 'pointer',
                    backgroundColor: highlightRow && 'highlight',
                    // @ts-ignore
                    '&:hover': {
                      backgroundColor: !row.canExpand && 'highlight',
                    },
                  }}
                  onClick={() => {
                    if (!row.canExpand) {
                      onSelect(row.original);
                      // capture the scroll position when linking to a zero page so that we can get back
                      // to the same spot in the table
                      setScrollPosition(window.scrollY);
                    }
                  }}
                >
                  {row.cells.map((cell, index) => {
                    let Cell = () => <div />;

                    if (cell.isGrouped) {
                      // If it's a grouped cell, add an expander and row count
                      Cell = () => (
                        <Flex sx={{ alignItems: 'center' }}>
                          <span
                            {...row.getToggleRowExpandedProps()}
                            sx={{ alignItems: 'center', display: 'flex' }}
                          >
                            {row.isExpanded ? (
                              <Icon
                                name={'arrow_down'}
                                sx={{ mr: 2, opacity: '75%' }}
                              />
                            ) : (
                              <Icon
                                name={'arrow_down'}
                                sx={{
                                  transform: 'rotate(270deg)',
                                  opacity: '75%',
                                  mr: 2,
                                }}
                              />
                            )}
                          </span>{' '}
                          <Icon
                            name={row.values.asset}
                            size={'coinSmall'}
                            sx={{ mr: 2 }}
                          />
                          {cell.render('Cell')} ({row.subRows.length})
                        </Flex>
                      );
                    } else if (cell.isAggregated) {
                      Cell = () => cell.render('Aggregated');
                    } else if (!cell.isPlaceholder) {
                      Cell = () =>
                        index === 0 || (index === 1 && groupedByExpiration) ? ( // Otherwise, just render the regular cell // For cells with repeated values, render null
                          <Flex>
                            <Icon
                              name={row.values.asset}
                              size={'coinSmall'}
                              mr={2}
                            />
                            {cell.render('Cell')}
                          </Flex>
                        ) : (
                          cell.render('Cell')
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
          })}
        </tbody>
      </table>
    </>
  );
}
