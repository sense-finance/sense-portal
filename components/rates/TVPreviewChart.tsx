/** @jsxImportSource theme-ui */
import { Flex, Grid, Text, Button, Image, jsx } from 'theme-ui';
import { css } from '@emotion/react';
import { Wrap } from 'raam';
import useSwr from 'swr';
import { withSize } from 'react-sizeme';
import groupBy from 'lodash/groupBy';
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
    dailyRates.push({ time: new Date(time).getTime() / 1000, value: hl2 });
  }
  return dailyRates;
}

function TVPreviewChart(props: {
  data: { date: number; earn: number; block: number }[];
  asset: string;
  size: { width: number; height: number };
}) {
  const container = useRef(null);
  const chart = useRef(null);
  const series = useRef(null);

  const hourlyData = useMemo(
    () =>
      props.data.map((d) => ({
        time: new Date(d.date).getTime() / 1000,
        value: round(d.earn, 3),
      })),
    [props.data]
  );

  const dailyData = useMemo(() => hourlyToDailyHL2(hourlyData), [hourlyData]);

  const [resolution, setResolution] = useState<'HOURLY' | 'DAILY'>('HOURLY');
  const [timeframe, setTimeframe] = useState<'7D' | '1M' | '1Y'>('7D');
  const [unsetButton, setUnsetButton] = useState<boolean>(false);

  const resolutionRef = useRef(null);
  const timeframeRef = useRef(null);

  (resolutionRef.current as any) = resolution;
  (timeframeRef.current as any) = timeframe;

  useEffect(() => {
    if (series.current !== null) {
      const datum = {
        HOURLY: hourlyData,
        DAILY: dailyData,
      };
      (series.current as any).setData(datum[resolution]);
    }
  }, [resolution]);

  const { data, error } = useSwr(`/api/rates/latest?network=${getNetwork()}&asset=${props.asset}`);

  useEffect(() => {
    if (series.current !== null) {
      (series.current as any).update({
        time: new Date(data.timestamp).getTime() / 1000,
        value: round(data.earn, 2),
      });
    }
  }, [data]);

  function trySetResolution(_resolution) {
    if (_resolution === 'HOURLY' && resolutionRef.current === 'DAILY') {
      const visibleRange = (chart.current as any).timeScale().getVisibleRange();
      const datum = {
        HOURLY: hourlyData,
        DAILY: dailyData,
      };
      (series.current as any).setData(datum[_resolution]);
      setResolution(_resolution);
      (chart.current as any).timeScale().setVisibleRange(visibleRange);
    } else if (_resolution === 'DAILY' && resolutionRef.current === 'HOURLY') {
      const visibleRange = (chart.current as any).timeScale().getVisibleRange();
      const datum = {
        HOURLY: hourlyData,
        DAILY: dailyData,
      };
      (series.current as any).setData(datum[_resolution]);
      resolutionRef.current = _resolution;
      setResolution(_resolution);
      (chart.current as any).timeScale().setVisibleRange(visibleRange);
    }
  }

  function tryUnsetButton() {
    setUnsetButton(true);
  }

  useEffect(() => {
    if (container.current !== null && typeof window !== 'undefined' && hourlyData !== undefined) {
      setTimeout(
        () =>
          (async () => {
            const { createChart } = await import('lightweight-charts');
            (chart.current as any) = createChart(container.current as any, {
              width: props.size.width,
              height: 500,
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

            (chart.current as any).applyOptions({
              layout: {
                fontFamily: 'TT Hoves',
              },
              localization: {
                priceFormatter: (price) => `${round(price, 2)}%`,
              },
              timeScale: { fixRightEdge: true, fixLeftEdge: true },
            });

            series.current = (chart.current as any).addAreaSeries({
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

            (series.current as any).setData(hourlyData);

            (chart.current as any)
              .timeScale()
              .setVisibleLogicalRange({ from: hourlyData.length - 24 * 7 + 1, to: hourlyData.length - 1 });

            (chart.current as any).timeScale().subscribeVisibleLogicalRangeChange((range) => {
              console.log(range.to - range.from, 'range');
              const D7Range = 166;
              const M1Range = 744;
              const Y1Range = 365;
              const diff = range.to - range.from;

              if (
                ![D7Range, M1Range, Y1Range].includes(diff) ||
                (chart.current as any).timeScale().scrollPosition() < 0
              ) {
                tryUnsetButton();
              }

              if (range.to - range.from < 80) {
                setTimeout(() => trySetResolution('HOURLY'));
              } else if (range.to - range.from > 2000) {
                setTimeout(() => trySetResolution('DAILY'));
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
        500
      );
    }
  }, []);

  useEffect(() => {
    if (chart.current !== null) {
      if (timeframe === '7D') {
        setResolution('HOURLY');
        (chart.current as any)
          .timeScale()
          .setVisibleLogicalRange({ from: hourlyData.length - (24 * 7 + 1), to: hourlyData.length - 1 });
        (chart.current as any).timeScale().scrollToRealTime();
      } else if (timeframe === '1M') {
        setResolution('HOURLY');
        (chart.current as any)
          .timeScale()
          .setVisibleLogicalRange({ from: hourlyData.length - (24 * 31 + 1), to: hourlyData.length - 1 });
        (chart.current as any).timeScale().scrollToRealTime();
      } else if (timeframe === '1Y') {
        setResolution('DAILY');
        (chart.current as any).timeScale().setVisibleLogicalRange({
          from: dailyData.length > 366 ? dailyData.length - 366 : dailyData.length,
          to: dailyData.length - 1,
        });
        (chart.current as any).timeScale().scrollToRealTime();
      }
    }
  }, [timeframe]);

  useEffect(() => {
    if (chart.current !== null) {
      (chart.current as any).resize(props.size.width, 500);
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
              setUnsetButton(false);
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
              setUnsetButton(false);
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
              setUnsetButton(false);
            }}
          >
            1Y
          </Button>
        </Wrap>

        <BlockIndicator
          live={data !== undefined}
          latestBlock={data ? data.block : props.data[props.data.length - 1].block || undefined}
        />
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
        {/* <Button variant="smallPrimary" sx={{ borderRadius: "small" }} onClick={() => setTimeframe("YTD")}>
          YTD
        </Button> */}
      </Flex>
    </div>
  );
}

export default withSize({ monitorHeight: true })(TVPreviewChart);
