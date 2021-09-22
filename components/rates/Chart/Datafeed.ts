import { stringifyUrl } from "query-string";
import invariant from "tiny-invariant";

import { ChartSubscriptionNotifier } from "./Subscriptions";
import Timeseries from "@/types/timeseries";
import { SupportedResolutions } from "@/lib/constants";
import { fetchJson, resolutionToMins } from "@/lib/utils";

import {
  IDatafeedChartApi,
  IExternalDatafeed,
  OnReadyCallback,
  SearchSymbolsCallback,
  ResolveCallback,
  ErrorCallback,
  LibrarySymbolInfo,
  ResolutionString,
  SubscribeBarsCallback,
  HistoryCallback,
  PeriodParams,
  Bar,
} from "@/public/chart/charting_library/datafeed-api";

export interface ChartTimeRange {
  start?: Date;
  end?: Date;
}

function roundToCandle(seconds: number, candleSeconds: number): number {
  return Math.floor(Math.floor(seconds / 60) / (candleSeconds / 60)) * candleSeconds;
}

class TraderatorDataFeed implements IDatafeedChartApi, IExternalDatafeed {
  private executionId?: string;
  private isGuest?: boolean;
  private unsubCBs: Record<string, () => void>;
  private lastOrderTick: number | null = null;
  private latestPlotTime: number | null = null;
  private subs?: ChartSubscriptionNotifier;

  private timeRange?: ChartTimeRange;

  constructor(subs?: ChartSubscriptionNotifier) {
    this.unsubCBs = {};
    this.subs = subs;
  }

  onReady(callback: OnReadyCallback) {
    setTimeout(() => {
      callback({
        exchanges: [],
        symbols_types: [],
        currency_codes: ["Native", "USD"],
        supports_marks: false,
        supports_time: false,
        supports_timescale_marks: false,
      });
    }, 0);
  }

  searchSymbols(_userInput: string, _exchange: string, _symbolType: string, onResult: SearchSymbolsCallback) {
    // Don't need this unless we want to use TV's symbol lookup UI
    onResult([]);
  }

  async resolveSymbol(symbolName: string, onResolve: ResolveCallback, onError: ErrorCallback, extension) {
    setTimeout(
      () =>
        onResolve({
          name: symbolName,
          full_name: symbolName,
          exchange: "",
          listed_exchange: "",
          ticker: symbolName,
          description: symbolName,
          supported_resolutions: Object.values(SupportedResolutions) as ResolutionString[],
          type: "crypto",
          session: "24x7",
          has_seconds: false,
          has_daily: true,
          has_intraday: true,
          has_weekly_and_monthly: false,
          intraday_multipliers: ["60"],
          has_no_volume: true,
          timezone: "Etc/UTC" as LibrarySymbolInfo["timezone"],
          original_currency_code: "Native",
          currency_code: extension.currencyCode ?? "Native",
          format: "price",
          minmov: 1,
          pricescale: 1000,
          minmove2: 0,
          fractional: false,
        }),
      0
    );
  }

  async getBars(
    symbolInfo: LibrarySymbolInfo,
    resolution: ResolutionString,
    periodParams: PeriodParams,
    onResult: HistoryCallback,
    onError: ErrorCallback
  ) {
    if (symbolInfo.ticker === "LOADING") return onResult([], { noData: true });

    if (symbolInfo.ticker!.match(/TAL/gi)) {
      symbolInfo.name = symbolInfo.name.split("#")[0];
    }

    const candleSize = resolutionToMins(resolution);
    const candleSeconds = candleSize * 60;

    const startTimeSeconds = roundToCandle(periodParams.from, candleSeconds);
    let endTimeSeconds = roundToCandle(periodParams.to, candleSeconds);

    // If the range end is exactly one full candle behind the current one, shift forward by one
    if (roundToCandle(new Date().getTime() / 1000, candleSeconds) - endTimeSeconds === candleSeconds) {
      endTimeSeconds += candleSeconds;
    }

    const startTime = new Date(startTimeSeconds * 1000);
    const endTime = new Date(endTimeSeconds * 1000);

    if (startTime > endTime) {
      console.warn("Chart start time higher than end time");
      // startTimeSeconds = Math.max(
      //   endTimeSeconds - candleSeconds * 100,
      //   (this.timeRange?.start?.getTime() ?? endTime.getTime()) / 1000
      // );
      // startTime = new Date(startTimeSeconds * 1000);
    }

    const resolutionStrings = {
      3600: SupportedResolutions.HOURLY,
      86400: SupportedResolutions.DAILY,
    };

    const formattedResolutionStr = resolutionStrings[candleSeconds];
    invariant(formattedResolutionStr !== undefined, "Unsupported resolution");

    const rates: Timeseries = await fetchJson(
      stringifyUrl({
        url: `/api/v0.1/rates/${symbolInfo.name}/series`,
        query: {
          from: startTime.toISOString(),
          to: endTime.toISOString(),
          network: "eth-mainnet",
          resolution: formattedResolutionStr,
        },
      })
    );

    console.log(
      stringifyUrl({
        url: `/api/v0.1/rates/${symbolInfo.name}/series`,
        query: {
          from: startTime.toISOString(),
          to: endTime.toISOString(),
          network: "eth-mainnet",
          resolution: formattedResolutionStr,
        },
      }),
      "url",
      rates
    );

    if (symbolInfo.ticker!.match(/TAL/gi)) {
      const datum: Bar[] = rates.map(([date, _, value]) => ({
        time: new Date(date).getTime(),
        open: value,
        close: value,
        high: value,
        low: value,
        volume: 0,
      }));

      const newTime = endTimeSeconds * 1000;
      if (this.latestPlotTime === null || newTime > this.latestPlotTime) {
        this.latestPlotTime = newTime;
      }
      onResult(datum, { noData: datum.length === 0 });
    } else {
      const datum: Bar[] = rates.map(([date, value]) => ({
        time: new Date(date).getTime(),
        open: value,
        close: value,
        high: value,
        low: value,
        volume: 0,
      }));

      const newTime = endTimeSeconds * 1000;
      if (this.latestPlotTime === null || newTime > this.latestPlotTime) {
        this.latestPlotTime = newTime;
      }

      onResult(datum, { noData: datum.length === 0 });
    }
  }

  subscribeBars(
    _symbolInfo: LibrarySymbolInfo,
    resolution: ResolutionString,
    onTick: SubscribeBarsCallback,
    listenerGuid: string,
    onResetCacheNeededCallback: () => void
  ) {
    if (!this.subs || listenerGuid.match(/LOADING/gi)) return;
    if (_symbolInfo.ticker!.match(/TAL/gi)) {
      this.unsubCBs[listenerGuid] = this.subs.onTalTick(([date, value]) => {
        const bar: Bar = {
          time: new Date(date).getTime(),
          open: value,
          close: value,
          high: value,
          low: value,
          volume: 0,
        };
        onTick(bar);
      });
    } else {
      this.unsubCBs[listenerGuid] = this.subs.onRateTick(([date, value]) => {
        const bar: Bar = {
          time: new Date(date).getTime(),
          open: value,
          close: value,
          high: value,
          low: value,
          volume: 0,
        };
        onTick(bar);
      });
    }
  }

  unsubscribeBars(listenerGuid: string) {
    this.unsubCBs[listenerGuid]?.(); // eslint disable is there until latest react-scripts works for us
  }
}

export default TraderatorDataFeed;
