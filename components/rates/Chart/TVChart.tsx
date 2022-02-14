/** @jsxImportSource theme-ui */
import { useRef, useEffect, useState } from "react";
import invariant from "tiny-invariant";
import dayjs from "dayjs";
import { useThemeUI, ThemeUIContextValue } from "theme-ui";

import Datafeed from "./Datafeed";
import { ChartSubscriptionNotifier } from "./Subscriptions";
import {
  widget,
  IChartingLibraryWidget,
  LanguageCode,
  ChartingLibraryWidgetOptions,
  ThemeName,
  ResolutionString,
} from "@/public/chart/charting_library/charting_library";
import { SupportedResolutions, timeframes as timeframeCtxs } from "@/lib/constants";
import { resolutionToMins } from "@/lib/utils";

export interface ChartContainerProps {
  symbol: string;
  subNotifier?: ChartSubscriptionNotifier;
  timeframe: typeof timeframeCtxs[number]["text"];
  underlying: undefined | string;
  noMktCap: undefined | boolean;
}

function getDefaultWidgetOptions({ theme, colorMode }: ThemeUIContextValue) {
  return {
    symbol: "LOADING",
    interval: SupportedResolutions.HOURLY as ResolutionString,
    library_path: "/chart/charting_library/",
    locale: "en" as LanguageCode,
    disabled_features: [
      "use_localstorage_for_settings",
      "study_templates",
      "header_symbol_search",
      "header_resolutions",
      "header_indicators",
      "header_compare",
      "header_settings",
      "header_undo_redo",
      "header_chart_type",
      // "header_widget",
      "control_bar",
      "popup_hints",
      "timeframes_toolbar",
      "border_around_the_chart",
      "edit_buttons_in_legend",
      "context_menus",
      "property_pages",
      "show_chart_property_page",
      "go_to_date",
      "items_favoriting",
      "compare_symbol",
      "symbol_info",
      "legend_context_menu",
      "volume_force_overlay",
      "create_volume_indicator_by_default",
      "display_market_status",
      "main_series_scale_menu",
      "left_toolbar",
    ],
    enabled_features: [
      // "pricescale_currency", TODO: re-enable this when we add the currency conversion feature
      "countdown",
    ],
    supported_resolutions: Object.values(SupportedResolutions) as ResolutionString[],
    fullscreen: false,
    autosize: true,
    overrides: {
      "paneProperties.background": "rgba(255, 255, 255, 0)",
      "paneProperties.horzGridProperties.color": "rgba(255, 255, 255, 0)",
      "paneProperties.vertGridProperties.color": "rgba(255, 255, 255, 0)",
      "paneProperties.axisProperties.alignLabels": true,
      "scalesProperties.backgroundColor": theme?.rawColors?.muted as string,
      "scalesProperties.fontSize": 14,
      "scalesProperties.textColor": theme?.rawColors?.text as string,
      "scalesProperties.lineColor": theme?.rawColors?.muted as string,
      "scalesProperties.showCurrency": true,

      "paneProperties.topMargin": 30,
      "paneProperties.bottomMargin": 20,
      "paneProperties.axisProperties.autoScale": true,
      "paneProperties.axisProperties.lockScale": false,
      "timeScale.rightOffset": 20,
      "mainSeriesProperties.priceAxisProperties.autoScale": true,
      "mainSeriesProperties.priceAxisProperties.autoScaleDisabled": false,

      "paneProperties.legendProperties.showLegend": false,
      "paneProperties.legendProperties.showBarChange": false,
      "paneProperties.legendProperties.showStudyArguments": false,
      "paneProperties.legendProperties.showStudyTitles": true,
      "paneProperties.legendProperties.showStudyValues": true,
      "paneProperties.legendProperties.showSeriesOHLC": true,
      "paneProperties.legendProperties.showSeriesTitle": false,

      "mainSeriesProperties.showPriceLine": false,
      "mainSeriesProperties.style": 3, // 3 is an area chart with a gradient, 2 is a line chart
      "mainSeriesProperties.lineStyle.color": theme?.rawColors?.primary as string,
      "mainSeriesProperties.areaStyle.linecolor": theme?.rawColors?.primary as string,
      "mainSeriesProperties.areaStyle.color1": "rgba(120, 190, 255, 0.28)",
      "mainSeriesProperties.areaStyle.color2": theme?.rawColors?.darkerPrimary as string,
      "mainSeriesProperties.areaStyle.linewidth": 3,
    },
    studies_overrides: {},
    theme: "Light" as ThemeName,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone as ChartingLibraryWidgetOptions["timezone"],
    loading_screen: {
      backgroundColor: theme?.rawColors?.muted as string,
      foregroundColor: theme?.rawColors?.primary as string,
    },
    custom_css_url: `/chart/css/${colorMode}-mode-overrides.css`,
  };
}

// TODO: latest returns block, compare block with provider's latest block from live indicator

function useChartingLib(
  props: ChartContainerProps,
  containerEl: React.MutableRefObject<HTMLDivElement | null>
) {
  // Reference to the charting library widget.
  const chartWidget = useRef<null | IChartingLibraryWidget>(null);

  const [loaded, setLoaded] = useState(false);

  const context = useThemeUI();

  useEffect(() => {
    // If the html element doesn't exist yet, skip this
    if (containerEl.current === null) return;
    // If we're still trying to figure out if the asset has a MKT CAP, don't load the chart
    if (props.noMktCap === undefined) return;

    // Teardown the widget if it already exists
    if (chartWidget.current !== null) {
      console.warn("TV Widget already exists. Tearing down and re-initializing");
      chartWidget.current.remove();
    }

    const widgetOptions = {
      ...getDefaultWidgetOptions(context),
      datafeed: new Datafeed(props.subNotifier),
      symbol: props.symbol,
      container: containerEl.current,
      custom_indicators_getter: function (PineJS) {
        return Promise.resolve([
          {
            name: "MKT-CAP",
            metainfo: {
              _metainfoVersion: 40,
              id: "MKT-CAP@tv-customstudies-1",
              scriptIdPart: "",
              name: "MKT-CAP",
              description: "MKT-CAP",
              shortDescription: `Market Cap ($)`,
              is_hidden_study: false,
              is_price_study: false,
              isCustomIndicator: true,
              plots: [{ id: "plot_0", type: "line" }],
              defaults: {
                styles: {
                  plot_0: {
                    linestyle: 0,
                    visible: true,
                    linewidth: 3,
                    // Plot type is Line
                    plottype: 2,
                    // Show price line
                    trackPrice: false,
                    // Set the plotted line color to dark red
                    color: context.theme?.rawColors?.orange5 as string,
                  },
                },
                // Precision is set to zero digits, e.g. 777
                precision: 0,
                inputs: {},
              },
              styles: {
                plot_0: {
                  // Output name will be displayed in the Style window
                  title: "MKT-CAP",
                  histogramBase: 0,
                },
              },
              inputs: [],
            },

            constructor: function () {
              this.init = function (context, inputCallback) {
                this._context = context;
                this._input = inputCallback;
                const symbol = PineJS.Std.ticker(this._context) + "#MKT-CAP";
                this._context.new_sym(symbol, PineJS.Std.period(this._context));
              };

              this.main = function (context, inputCallback) {
                this._context = context;
                this._input = inputCallback;
                this._context.select_sym(1);
                const v = PineJS.Std.close(this._context);
                return [v];
              };
            },
          },
        ]);
      },
    };

    const _chartWidget = new widget(widgetOptions);
    chartWidget.current = _chartWidget;

    _chartWidget.onChartReady(() => {
      if (!props.noMktCap) {
        _chartWidget.chart().createStudy("MKT-CAP", false, true);
      }
      setLoaded(true);
    });

    // For client-side dev experiments
    // @ts-ignore
    window.tvWidget = _chartWidget;

    // Teardown
    return () => {
      _chartWidget.remove();
    };
  }, [props.noMktCap, context.colorMode]);

  // Update the chart's timeframe (visible date range and resolution).
  useEffect(() => {
    if (loaded && chartWidget.current !== null) {
      const timeframeCtx = timeframeCtxs.find((tf) => tf.text === props.timeframe);
      invariant(timeframeCtx, "Should successfuly find timeframe.");
      try {
        const activeChart = chartWidget.current.activeChart();
        // If the resolution is changing, set the new resolution before updating the visible range.
        if (resolutionToMins(timeframeCtx.resolution) !== resolutionToMins(activeChart.resolution())) {
          activeChart.setResolution(timeframeCtx.resolution as ResolutionString, () => {
            activeChart.setVisibleRange(
              {
                from: dayjs().subtract(timeframeCtx.lookback.period, timeframeCtx.lookback.interval).unix(),
                to: dayjs().unix(),
              },
              { percentRightMargin: 5 }
            );
          });
          // Otherwise, just update the visible range.
        } else {
          activeChart.setVisibleRange(
            {
              from: dayjs().subtract(timeframeCtx.lookback.period, timeframeCtx.lookback.interval).unix(),
              to: dayjs().unix(),
            },
            { percentRightMargin: 5 }
          );
        }
        // This catch should only trigger when the active chart is removed during hot reloads.
      } catch (e) {
        // TODO: log an error event to notify the team if this happens in production.
        console.warn("Active chart unavailable", e);
      }
    }
  }, [props.timeframe, loaded]);
}

export default function TVChart(props: ChartContainerProps): JSX.Element {
  const containerEl = useRef<HTMLDivElement | null>(null);

  useChartingLib(props, containerEl);

  return (
    <div
      ref={containerEl}
      sx={{
        height: "100%",
        display: "flex",
        ".valueValue-3kA0oJs5::after": {
          content: `"fff"`,
        },
      }}
    />
  );
}
