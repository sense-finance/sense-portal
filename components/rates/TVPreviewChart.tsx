/** @jsxImportSource theme-ui */
import { Flex, Grid, Text, Button, Image, jsx } from 'theme-ui';
// import { css } from "@emotion/react";
// import { Wrap } from "raam";
// import useSwr from "swr";
// import { withSize } from "react-sizeme";
// import groupBy from "lodash/groupBy";
// import throttle from "lodash/throttle";
// import debounce from "lodash/debounce";
// import moment from "moment";
// import invariant from "tiny-invariant";

// import { useRef, useEffect, useMemo, useState } from "react";
// import round from "lodash/round";
// import { getNetwork } from "../../lib/network";
// import BlockIndicator from "./BlockIndicator";

// function addRealTimeScrollBtn(element, chart, width, height) {
//   const button = document.createElement("div");
//   button.className = "go-to-realtime-button";
//   button.style.left = width - 27 - 60 + "px";
//   button.style.top = height - 27 - 30 + "px";
//   button.style.color = "#4c525e";
//   button.innerHTML =
//     '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14" width="14" height="14"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2" d="M6.5 1.5l5 5.5-5 5.5M3 4l2.5 3L3 10"></path></svg>';
//   element.appendChild(button);

//   const timeScale = chart.timeScale();
//   timeScale.subscribeVisibleTimeRangeChange(function () {
//     const buttonVisible = timeScale.scrollPosition() < 0;
//     button.style.display = buttonVisible ? "block" : "none";
//   });

//   button.addEventListener("click", function () {
//     timeScale.scrollToRealTime();
//   });

//   button.addEventListener("mouseover", function () {
//     button.style.background = "rgba(250, 250, 250, 1)";
//     button.style.color = "#000";
//   });

//   button.addEventListener("mouseout", function () {
//     button.style.background = "rgba(250, 250, 250, 0.6)";
//     button.style.color = "#4c525e";
//   });
// }

// function addTooltip(element, chart, series, assetName) {
//   function businessDayToString(businessDay) {
//     return businessDay.year + "-" + businessDay.month + "-" + businessDay.day;
//   }
//   const toolTipWidth = 80;
//   const toolTipHeight = 80;
//   const toolTipMargin = 15;
//   const toolTip = document.createElement("div");
//   toolTip.className = "floating-tooltip-2";
//   element.appendChild(toolTip);
//   let comparators = [];
//   chart.subscribeCrosshairMove((param) => {
//     if (
//       param.point === undefined ||
//       !param.time ||
//       param.point.x < 0 ||
//       param.point.x > element.clientWidth ||
//       param.point.y < 0 ||
//       param.point.y > element.clientHeight
//     ) {
//       toolTip.style.display = "none";
//     } else {
//       const dateStr = businessDayToString(param.time);
//       toolTip.style.display = "block";
//       const price = param.seriesPrices.get(series);
//       toolTip.innerHTML =
//         `<div style="color: #001520">${assetName}</div><div style="font-size: 24px; margin: 4px 0px; color: #21384d">` +
//         round(price, 2) +
//         "%";
//       let topCoordinate = series.priceToCoordinate(price);
//       for (let c of comparators) {
//         const price = param.seriesPrices.get(c.series);
//         toolTip.innerHTML +=
//           `<div style="color: #001520">${c.asset}</div><div style="font-size: 24px; margin: 4px 0px; color: #21384d">` +
//           round(price, 2) +
//           "%";
//         topCoordinate = Math.min(topCoordinate, c.series.priceToCoordinate(price));
//       }
//       // '</div><div style="color: #21384d">' + dateStr + "</div>";
//       // const coordinate = series.priceToCoordinate(price);
//       let shiftedCoordinate = param.point.x - 50;
//       if (topCoordinate === null) {
//         return;
//       }
//       shiftedCoordinate = Math.max(0, Math.min(element.clientWidth - toolTipWidth, shiftedCoordinate));
//       const coordinateY =
//         topCoordinate - toolTipHeight - toolTipMargin > 0
//           ? topCoordinate - toolTipHeight - toolTipMargin
//           : Math.max(
//               0,
//               Math.min(element.clientHeight - toolTipHeight - toolTipMargin, topCoordinate + toolTipMargin)
//             );
//       toolTip.style.left = shiftedCoordinate + "px";
//       toolTip.style.top = coordinateY + "px";
//     }
//   });

//   return {
//     setComparators: (_comparators) => {
//       comparators = _comparators;
//     },
//   };
// }

// function hourlyToDailyHL2(data) {
//   const dayGroups = groupBy(data, (d) => moment(d.time * 1000).startOf("day"));
//   const dailyRates: { time: number; value: number }[] = [];
//   for (const [time, values] of Object.entries(dayGroups)) {
//     let max = values[0].value,
//       min = values[0].value;
//     for (const { value } of values) {
//       if (value > max) {
//         max = value;
//       } else if (value < min) {
//         min = value;
//       }
//     }
//     const hl2 = (max + min) / 2;
//     dailyRates.push({ time: new Date(time).getTime() / 1000, value: round(hl2, 3) });
//   }
//   dailyRates.sort((a, b) => a.time - b.time);
//   return dailyRates;
// }

// class TVChartFull {
//   element: HTMLElement;
//   _resolution: undefined | "HOURLY" | "DAILY";
//   _data:
//     | undefined
//     | {
//         [key in "HOURLY" | "DAILY"]: { time: number; value: number }[];
//       };
//   chart: any;
//   series: any;
//   comparators: any;
//   tooltipHandler: any;
//   palette: string[];
//   constructor(_element, _palette) {
//     this.element = _element;
//     this.palette = _palette;
//     this.comparators = [];
//   }

//   async create(
//     data: {
//       [key in "HOURLY" | "DAILY"]: { time: number; value: number }[];
//     },
//     assetName: string,
//     [width, height]: [width: number, height: number]
//   ) {
//     this._data = data;
//     const { createChart } = await import("lightweight-charts");
//     this.chart = createChart(this.element, {
//       width,
//       height,
//       rightPriceScale: {
//         scaleMargins: {
//           top: 0.35,
//           bottom: 0.2,
//         },
//         borderVisible: false,
//       },
//       timeScale: {
//         rightOffset: 2,
//         timeVisible: true,
//         borderVisible: false,
//         secondsVisible: false,
//       },
//       grid: {
//         horzLines: {
//           visible: false,
//           color: "#eee",
//         },
//         vertLines: {
//           visible: false,
//           color: "#ffffff",
//         },
//       },
//     });
//     this.chart.applyOptions({
//       layout: {
//         fontFamily: "TT Hoves",
//       },
//       localization: {
//         priceFormatter: (price) => `${round(price, 2)}%`,
//       },
//       timeScale: { fixRightEdge: true },
//     });

//     this.setTimeframe("7D");

//     // const setter = debounce((type: "HOURLY" | "DAILY") => {
//     //   this.setResolution(type);
//     // }, 250);

//     // this.chart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
//     //   if (range) {
//     //     if (range.to - range.from < 40) {
//     //       // console.log("under");
//     //       setter("HOURLY");
//     //       // this.setResolution("HOURLY");
//     //     } else if (range.to - range.from > 2200) {
//     //       // this.setResolution("DAILY");
//     //       setter("DAILY");
//     //       // console.log("over");
//     //     }
//     //   }
//     // });

//     const hanlder = addTooltip(this.element, this.chart, this.series, assetName);
//     this.tooltipHandler = hanlder;
//     addRealTimeScrollBtn(this.element, this.chart, width, height);
//   }

//   setResolution(resolution: "HOURLY" | "DAILY") {
//     invariant(this.chart, "Must create chart first");
//     invariant(this._data, "Data must be available to the chart object");
//     console.log("setResolution");

//     if (resolution !== this._resolution) {
//       this._resolution = resolution;
//       if (this.series !== undefined) {
//         this.chart.removeSeries(this.series);
//         this.series = null;
//       }

//       this.series = this.chart.addAreaSeries({
//         topColor: "rgba(69, 166, 255, 0.4)",
//         bottomColor: "rgba(0, 120, 255, 0.0)",
//         lineColor: "#45A6FF",
//         lineWidth: 3,
//         autoscaleInfoProvider: (original) => {
//           const res = original();
//           if (res !== null && res.priceRange.minValue < 0) {
//             res.priceRange.minValue = 0;
//           }
//           return res;
//         },
//       });

//       console.log("set data", this._data[resolution]);
//       this.series.setData(this._data[resolution]);
//     }
//   }

//   setTimeframe(resolution: "7D" | "1M" | "YTD" | "1Y") {
//     console.log("setTimeframe");
//     if (this.chart && this._data) {
//       switch (resolution) {
//         case "1M":
//           this.setResolution("HOURLY");
//           const monthAgo = new Date();
//           // Set date to a month ago.
//           monthAgo.setMonth(monthAgo.getMonth() - 1);
//           this.chart.timeScale().setVisibleRange({
//             from: monthAgo.getTime() / 1000,
//             to: new Date().getTime() / 1000,
//           });
//           break;

//         case "YTD":
//           this.setResolution("DAILY");
//           const ytd = new Date(new Date().getFullYear(), 0, 1);
//           this.chart.timeScale().setVisibleRange({
//             from: ytd.getTime() / 1000,
//             to: new Date().getTime() / 1000,
//           });
//           break;

//         case "1Y":
//           this.setResolution("DAILY");
//           const yearAgo = new Date();
//           yearAgo.setFullYear(yearAgo.getFullYear() - 1);
//           // Set date to a year ago.
//           this.chart.timeScale().setVisibleRange({
//             from: yearAgo.getTime() / 1000,
//             to: new Date().getTime() / 1000,
//           });
//           break;

//         case "7D":
//         default:
//           this.setResolution("HOURLY");
//           const weekAgo = new Date();
//           // Set date to a week ago.
//           weekAgo.setDate(weekAgo.getDate() - 7);
//           this.chart.timeScale().setVisibleRange({
//             from: weekAgo.getTime() / 1000,
//             to: new Date().getTime() / 1000,
//           });
//       }
//     }
//   }

//   setComparators(comparatorObj) {
//     for (let _oldC of this.comparators) {
//       this.chart.removeSeries(_oldC.series);
//     }

//     this.comparators = [];
//     let paletteIndex = 0;
//     for (let [asset, data] of Object.entries(comparatorObj)) {
//       const series = this.chart.addLineSeries({
//         color: this.palette[paletteIndex % this.palette.length],
//         lineWidth: 3,
//         autoscaleInfoProvider: (original) => {
//           const res = original();
//           if (res !== null && res.priceRange.minValue < 0) {
//             res.priceRange.minValue = 0;
//           }
//           return res;
//         },
//       });
//       paletteIndex++;

//       const hourly = data.map((d) => ({
//         time: new Date(d.date).getTime() / 1000,
//         value: round(d.earn, 3),
//       }));

//       series.setData(hourly);

//       this.comparators.push({ series, data, asset });
//     }

//     this.tooltipHandler.setComparators(this.comparators);
//   }

//   update(datum) {
//     this.series.update({
//       time: new Date(datum.timestamp).getTime() / 1000,
//       value: round(datum.earn, 3),
//     });
//   }

//   resize(width, height) {
//     if (this.chart !== undefined) {
//       this.chart.resize(width, height);
//     }
//   }

//   dispose() {
//     this.chart.remove();
//   }
// }

// const HEIGHT = 500;

// function TVPreviewChart(props: {
//   data: { date: number; earn: number; block: number }[];
//   asset: string;
//   comparators: { [asset: string]: { date: number; earn: number; block: number }[] };
//   size: { width: number; height: number };
//   palette;
// }) {
//   const container = useRef<HTMLDivElement>(null);
//   const chart = useRef<any>(null);

//   const hourlyData = useMemo(
//     () =>
//       props.data.map((d) => ({
//         time: new Date(d.date).getTime() / 1000,
//         value: round(d.earn, 3),
//       })),
//     [props.data]
//   );

//   const dailyData = useMemo(() => hourlyToDailyHL2(hourlyData), [hourlyData]);

//   const { data, error } = useSwr(`/api/rates/latest?network=${getNetwork()}&asset=${props.asset}`);

//   // useEffect(() => {
//   //   if (chart.current !== null) {
//   //     chart.current.update({ time: new Date(data.timestamp).getTime() / 1000, value: round(data.earn, 3) });
//   //   }
//   // }, [data]);

//   useEffect(() => {
//     if (Object.keys(props.comparators).length > 0 && chart.current) {
//       chart.current.setComparators(props.comparators);
//     }
//   }, [props.comparators]);

//   useEffect(() => {
//     chart.current = new TVChartFull(container.current, props.palette);

//     if (window !== "undefined") {
//       (async () => {
//         console.log("creating chart");
//         await chart.current.create({ HOURLY: hourlyData, DAILY: dailyData }, props.asset, [
//           props.size.width,
//           HEIGHT,
//         ]);
//         console.log("chart created");
//       })();
//     }
//     return () => {
//       chart.current.dispose();
//     };
//   }, []);

//   useEffect(() => {
//     if (chart.current !== null) {
//       chart.current.resize(props.size.width, HEIGHT);
//     }
//   }, [props.size.width]);

//   return (
//     <div>
//       <Flex sx={{ justifyContent: "space-between", width: "100%" }}>
//         <Wrap sx={{ mt: 3, mb: 3 }}>
//           <Button
//             variant="smallPrimary"
//             sx={{
//               borderRadius: "small",
//               bg: "background",
//               color: "text",
//             }}
//             onClick={() => chart.current.setTimeframe("7D")}
//           >
//             7D
//           </Button>
//           <Button
//             variant="smallPrimary"
//             sx={{
//               borderRadius: "small",
//               bg: "background",
//               color: "text",
//             }}
//             onClick={() => chart.current.setTimeframe("1M")}
//           >
//             1M
//           </Button>
//           <Button
//             variant="smallPrimary"
//             sx={{
//               borderRadius: "small",
//               bg: "background",
//               color: "text",
//             }}
//             onClick={() => chart.current.setTimeframe("YTD")}
//           >
//             YTD
//           </Button>
//           <Button
//             variant="smallPrimary"
//             sx={{
//               borderRadius: "small",
//               bg: "background",
//               color: "text",
//             }}
//             onClick={() => chart.current.setTimeframe("1Y")}
//           >
//             1Y
//           </Button>
//         </Wrap>
//         {data ? <BlockIndicator live={true} latestBlock={data ? data.block : undefined} /> : null}
//       </Flex>

//       <Flex
//         sx={{
//           flexDirection: "column",
//           height: "500px",
//           width: "100%",
//           maxHeight: "500px",
//           maxWidth: "100%",
//           position: "relative",
//         }}
//         css={css`
//           .floating-tooltip-2 {
//             width: 96px;
//             height: 80px;
//             position: absolute;
//             display: none;
//             padding: 8px;
//             box-sizing: border-box;
//             font-size: 12px;
//             color: #131722;
//             background-color: rgba(255, 255, 255, 1);
//             text-align: left;
//             z-index: 1000;
//             top: 12px;
//             left: 12px;
//             pointer-events: none;
//             border: 1px solid #001520;
//             border-radius: 2px;
//           }
//           .go-to-realtime-button {
//             width: 27px;
//             height: 27px;
//             position: absolute;
//             display: none;
//             padding: 7px;
//             box-sizing: border-box;
//             font-size: 10px;
//             border-radius: 50%;
//             text-align: center;
//             z-index: 1000;
//             color: #b2b5be;
//             background: rgba(250, 250, 250, 0.95);
//             box-shadow: 0 2px 5px 0 rgba(117, 134, 150, 0.45);
//           }
//         `}
//         {...props}
//       >
//         <div ref={container} sx={{ position: "relative" }} />
//       </Flex>
//     </div>
//   );
// }

// export default withSize({ monitorHeight: true })(TVPreviewChart);
