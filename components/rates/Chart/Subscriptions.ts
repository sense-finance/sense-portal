import { Bar } from "@/public/chart/charting_library/datafeed-api";

export interface PlotValue {
  time: number;
  value: number;
}

export interface ColorChange {
  time: number;
  value: string;
}

type RateTickCallback = ([string, number]) => void;
type MktCapTickCallback = ([string, number]) => void;
type UnsubscribeCallback = () => void;

export interface ChartSubscriptionNotifier {
  onRateTick(cb: RateTickCallback): UnsubscribeCallback;
  onMktCapTick(cb: RateTickCallback): UnsubscribeCallback;
  cleanup(): void;
}

export interface ChartSubscriptionSource {
  newRateTick(rateTick: [string, number]): void;
  newMktCapTick(rateTick: [string, number]): void;
}

export default class ChartSubscriptions implements ChartSubscriptionSource, ChartSubscriptionNotifier {
  private _rateSubs: RateTickCallback[] = [];
  private _latestRateTick: [string, number] | null = null;
  private _mktCapSubs: MktCapTickCallback[] = [];
  private _latestMktCapTick: [string, number] | null = null;

  /**
   * Builds a callback that removes the given callback from the subscribers list.
   * @param from The array to remove the callback from
   * @param cb The callback to remove from the array
   */
  private _unsubCB(from: any[], cb: any): UnsubscribeCallback {
    return () => from.splice(from.indexOf(cb), 1);
  }

  onRateTick(cb: RateTickCallback): UnsubscribeCallback {
    this._rateSubs.push(cb);
    if (this._latestRateTick) {
      cb(this._latestRateTick);
    }
    return this._unsubCB(this._rateSubs, cb);
  }

  onMktCapTick(cb: MktCapTickCallback): UnsubscribeCallback {
    this._mktCapSubs.push(cb);
    if (this._latestMktCapTick) {
      cb(this._latestMktCapTick);
    }
    return this._unsubCB(this._mktCapSubs, cb);
  }

  newRateTick(rateTick: [string, number]): void {
    this._latestRateTick = rateTick;
    this._rateSubs.forEach((cb) => cb(rateTick));
  }

  newMktCapTick(mktCapTick: [string, number]): void {
    this._latestMktCapTick = mktCapTick;
    this._mktCapSubs.forEach((cb) => cb(mktCapTick));
  }

  cleanup(): void {
    this._rateSubs = [];
    this._mktCapSubs = [];
  }
}
