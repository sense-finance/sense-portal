/** @jsxImportSource theme-ui */
import { Flex, Grid, Text, Button, Image, jsx } from 'theme-ui';
import { css } from '@emotion/react';
import { Wrap } from 'raam';
import useSwr from 'swr';
import { withSize } from 'react-sizeme';
import groupBy from 'lodash/groupBy';
import throttle from 'lodash/throttle';
import debounce from 'lodash/debounce';
import moment from 'moment';

import { useRef, useEffect, useMemo, useState } from 'react';
import round from 'lodash/round';
import { getNetwork } from '../../lib/network';
import BlockIndicator from './BlockIndicator';

function hourlyToDailyHL2(data) {
  const dayGroups = groupBy(data, (d) => moment(d.time * 1000).startOf('day'));
  const dailyRates: { time: number; value: number }[] = [];
  for (const [time, values] of Object.entries(dayGroups)) {
    let max = values[0].value,
      min = values[0].value;
    for (const { value } of values) {
      if (value > max) {
        max = value;
      } else if (value < min) {
        min = value;
      }
    }
    const hl2 = (max + min) / 2;
    dailyRates.push({ time: new Date(time).getTime() / 1000, value: round(hl2, 3) });
  }
  dailyRates.sort((a, b) => a.time - b.time);
  return dailyRates;
}

const HEIGHT = 500;

function TVPreviewChart(props: {
  data: { date: number; earn: number; block: number }[];
  asset: string;
  size: { width: number; height: number };
}) {
  const container = useRef<HTMLDivElement>(null);
  const chart = useRef<any>(null);
  const series = useRef<any>(null);

  const hourlyData = useMemo(
    () =>
      props.data.map((d) => ({
        time: new Date(d.date).getTime() / 1000,
        value: round(d.earn, 3),
      })),
    [props.data]
  );

  const dailyData = useMemo(() => hourlyToDailyHL2(hourlyData), [hourlyData]);

  const [timeframe, setTimeframe] = useState<'7D' | '1M' | '1Y'>('7D');
  const [resRange, setResRange] = useState<{
    resolution: 'HOURLY' | 'DAILY';
    range: { from: number; to: number } | null;
  }>({ resolution: 'HOURLY', range: null });

  const resolutionRef = useRef<'HOURLY' | 'DAILY'>('HOURLY');

  const { data, error } = useSwr(`/api/rates/latest?network=${getNetwork()}&asset=${props.asset}`);

  const setChartData = throttle((data) => {
    if (series.current) {
      chart.current.removeSeries(series.current);
      series.current = null;
    }
    series.current = chart.current.addAreaSeries({
      topColor: 'rgba(69, 166, 255, 0.4)',
      bottomColor: 'rgba(0, 120, 255, 0.0)',
      lineColor: '#45A6FF',
      lineWidth: 3,
      autoscaleInfoProvider: (original) => {
        const res = original();
        if (res !== null && res.priceRange.minValue <= 0) {
          res.priceRange.minValue = 0;
        }
        return res;
      },
    });

    series.current.setData(data);
  }, 100);

  useEffect(() => {
    if (series.current !== null) {
      const datum = {
        HOURLY: hourlyData,
        DAILY: dailyData,
      };
      setChartData(datum[resRange.resolution]);
      resolutionRef.current = resRange.resolution;
      if (resRange.range) {
        chart.current.timeScale().setVisibleRange(resRange.range);
      }
    }
  }, [resRange.resolution]);

  useEffect(() => {
    if (series.current !== null) {
      series.current.update({
        time: new Date(data.timestamp).getTime() / 1000,
        value: round(data.earn, 3),
      });
    }
  }, [data]);

  useEffect(() => {
    if (window !== 'undefined') {
      (async () => {
        const { createChart } = await import('lightweight-charts');
        chart.current = createChart(container.current as any, {
          width: props.size.width,
          height: HEIGHT,
          rightPriceScale: {
            scaleMargins: {
              top: 0.35,
              bottom: 0.2,
            },
            borderVisible: false,
          },
          timeScale: {
            rightOffset: 2,
            timeVisible: true,
            borderVisible: false,
            secondsVisible: false,
          },
          grid: {
            horzLines: {
              visible: false,
              color: '#eee',
            },
            vertLines: {
              visible: false,
              color: '#ffffff',
            },
          },
        });

        chart.current.applyOptions({
          layout: {
            fontFamily: 'TT Hoves',
          },
          localization: {
            priceFormatter: (price) => `${round(price, 2)}%`,
          },
          // timeScale: { fixRightEdge: true },
        });

        setChartData(hourlyData);

        chart.current
          .timeScale()
          .setVisibleLogicalRange({ from: hourlyData.length - 24 * 7 + 1, to: hourlyData.length - 1 });

        chart.current.timeScale().subscribeVisibleLogicalRangeChange((range) => {
          if (range) {
            if (range.to - range.from < 40) {
              if (resolutionRef.current !== 'HOURLY') {
                const range = chart.current.timeScale().getVisibleRange();
                setTimeout(() => setResRange({ resolution: 'HOURLY', range }), 500);
              }
            } else if (range.to - range.from > 2200) {
              if (resolutionRef.current !== 'DAILY') {
                const range = chart.current.timeScale().getVisibleRange();
                setResRange({ resolution: 'DAILY', range });
              }
            }
          }
        });

        function businessDayToString(businessDay) {
          return businessDay.year + '-' + businessDay.month + '-' + businessDay.day;
        }

        const toolTipWidth = 80;
        const toolTipHeight = 80;
        const toolTipMargin = 15;

        const toolTip = document.createElement('div');
        toolTip.className = 'floating-tooltip-2';
        (container.current as any).appendChild(toolTip);

        // update tooltip
        (chart.current as any).subscribeCrosshairMove(function (param) {
          if (
            param.point === undefined ||
            !param.time ||
            param.point.x < 0 ||
            param.point.x > (container.current as any).clientWidth ||
            param.point.y < 0 ||
            param.point.y > (container.current as any).clientHeight
          ) {
            toolTip.style.display = 'none';
          } else {
            const dateStr = businessDayToString(param.time);
            toolTip.style.display = 'block';
            const price = param.seriesPrices.get(series.current);
            toolTip.innerHTML =
              `<div style="color: #001520">${props.asset}</div><div style="font-size: 24px; margin: 4px 0px; color: #21384d">` +
              round(price, 2) +
              '%';
            '</div><div style="color: #21384d">' + dateStr + '</div>';
            const coordinate = (series.current as any).priceToCoordinate(price);
            let shiftedCoordinate = param.point.x - 50;
            if (coordinate === null) {
              return;
            }
            shiftedCoordinate = Math.max(
              0,
              Math.min((container.current as any).clientWidth - toolTipWidth, shiftedCoordinate)
            );
            const coordinateY =
              coordinate - toolTipHeight - toolTipMargin > 0
                ? coordinate - toolTipHeight - toolTipMargin
                : Math.max(
                    0,
                    Math.min(
                      (container.current as any).clientHeight - toolTipHeight - toolTipMargin,
                      coordinate + toolTipMargin
                    )
                  );
            toolTip.style.left = shiftedCoordinate + 'px';
            toolTip.style.top = coordinateY + 'px';
          }
        });

        const width = 27;
        const height = 27;

        const button = document.createElement('div');
        button.className = 'go-to-realtime-button';
        button.style.left = props.size.width - width - 60 + 'px';
        button.style.top = 500 - height - 30 + 'px';
        button.style.color = '#4c525e';
        button.innerHTML =
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14" width="14" height="14"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2" d="M6.5 1.5l5 5.5-5 5.5M3 4l2.5 3L3 10"></path></svg>';
        (container.current as any).appendChild(button);

        const timeScale = (chart.current as any).timeScale();
        timeScale.subscribeVisibleTimeRangeChange(function () {
          const buttonVisible = timeScale.scrollPosition() < 0;
          button.style.display = buttonVisible ? 'block' : 'none';
        });

        button.addEventListener('click', function () {
          timeScale.scrollToRealTime();
        });

        button.addEventListener('mouseover', function () {
          button.style.background = 'rgba(250, 250, 250, 1)';
          button.style.color = '#000';
        });

        button.addEventListener('mouseout', function () {
          button.style.background = 'rgba(250, 250, 250, 0.6)';
          button.style.color = '#4c525e';
        });
      })(),
        500;
    }
    return () => {
      chart.current.remove();
    };
  }, []);

  useEffect(() => {
    if (chart.current !== null) {
      if (timeframe === '7D') {
        if (resolutionRef.current !== 'HOURLY') {
          // setChartData(hourlyData);
          setResRange({ resolution: 'HOURLY', range: null });
          resolutionRef.current = 'HOURLY';
        }
        // chart.current.timeScale().setVisibleLogicalRange({
        //   from: hourlyData.length > 24 * 7 + 1 ? hourlyData.length - (24 * 7 + 1) : 0,
        //   to: hourlyData.length - 1,
        // });
        // chart.current.timeScale().scrollToRealTime();
      } else if (timeframe === '1M') {
        if (resolutionRef.current !== 'HOURLY') {
          // setChartData(hourlyData);
          setResRange({ resolution: 'HOURLY', range: null });
          resolutionRef.current = 'HOURLY';
        }
        // chart.current.timeScale().setVisibleLogicalRange({
        //   from: hourlyData.length > 24 * 31 + 1 ? hourlyData.length - (24 * 31 + 1) : 0,
        //   to: hourlyData.length - 1,
        // });
        // chart.current.timeScale().scrollToRealTime();
      } else if (timeframe === '1Y') {
        if (resolutionRef.current !== 'DAILY') {
          // setChartData(dailyData);
          setResRange({ resolution: 'DAILY', range: null });
          resolutionRef.current = 'DAILY';
        }
        // chart.current.timeScale().setVisibleLogicalRange({
        //   from: dailyData.length > 366 ? dailyData.length - 366 : 0,
        //   to: dailyData.length - 1,
        // });
        // chart.current.timeScale().scrollToRealTime();
      }
    }
  }, [timeframe]);

  useEffect(() => {
    if (chart.current !== null) {
      chart.current.resize(props.size.width, HEIGHT);
    }
  }, [props.size.width]);

  return (
    <div>
      <Flex sx={{ justifyContent: 'space-between', width: '100%' }}>
        <Wrap sx={{ mt: 3, mb: 3 }}>
          <Button
            variant="smallPrimary"
            sx={{
              borderRadius: 'small',
              bg: 'background',
              color: 'text',
            }}
            onClick={() => {
              setTimeframe('7D');
            }}
          >
            7D
          </Button>
          <Button
            variant="smallPrimary"
            sx={{
              borderRadius: 'small',
              bg: 'background',
              color: 'text',
            }}
            onClick={() => {
              setTimeframe('1M');
            }}
          >
            1M
          </Button>
          <Button
            variant="smallPrimary"
            sx={{
              borderRadius: 'small',
              bg: 'background',
              color: 'text',
            }}
            onClick={() => {
              setTimeframe('1Y');
            }}
          >
            1Y
          </Button>
        </Wrap>
        {data ? (
          <BlockIndicator
            live={true}
            latestBlock={data ? data.block : props.data[props.data.length - 1].block || undefined}
          />
        ) : null}
      </Flex>

      <Flex
        sx={{
          flexDirection: 'column',
          height: '500px',
          width: '100%',
          maxHeight: '500px',
          maxWidth: '100%',
          position: 'relative',
        }}
        css={css`
          .floating-tooltip-2 {
            width: 96px;
            height: 80px;
            position: absolute;
            display: none;
            padding: 8px;
            box-sizing: border-box;
            font-size: 12px;
            color: #131722;
            background-color: rgba(255, 255, 255, 1);
            text-align: left;
            z-index: 1000;
            top: 12px;
            left: 12px;
            pointer-events: none;
            border: 1px solid #001520;
            border-radius: 2px;
          }
          .go-to-realtime-button {
            width: 27px;
            height: 27px;
            position: absolute;
            display: none;
            padding: 7px;
            box-sizing: border-box;
            font-size: 10px;
            border-radius: 50%;
            text-align: center;
            z-index: 1000;
            color: #b2b5be;
            background: rgba(250, 250, 250, 0.95);
            box-shadow: 0 2px 5px 0 rgba(117, 134, 150, 0.45);
          }
        `}
        {...props}
      >
        <div ref={container} sx={{ position: 'relative' }} />
      </Flex>
    </div>
  );
}

export default withSize({ monitorHeight: true })(TVPreviewChart);
