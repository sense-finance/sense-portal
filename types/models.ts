import { ConnectorName } from "@/lib/connectors";
import BigNumber from "bignumber.js";
import { dayjs } from "@/lib/dayjs";

export type Account = {
  name: ConnectorName;
  address: string;
  type: string;
};

export type Rate = {
  timestamp: string;
  ticker: string;
  protocol: string;
  chain: string;
  underlying: string;
  block: number;
  mktCap: null | number;
  earn: null | number;
  borrow: null | number;
};

export type SeriesInitialized = {
  adapter: string;
  maturity: dayjs.Dayjs;
  zero: string;
  claim: string;
  sponsor: string;
  target: string;
};

export type Timeseries = [string, number, number | null][]; // [ISO date string, rate, market cap][]

export interface Token {
  balance: BigNumber;
  address: string;
}

export interface FixedTermToken extends Token {
  target: string;
  underlying: string;
  maturity: dayjs.Dayjs;
  series: SeriesInitialized;
  apy?: number;
  totalPricePurchasedInUnderlying: BigNumber;
}

export interface Zero extends FixedTermToken {
  kind: "zero";
  balanceInUnderlying: BigNumber;
  totalSellPriceInUnderlying: BigNumber;
}

export interface Claim extends FixedTermToken {
  kind: "claim";
  balanceInUnderlying: BigNumber;
  totalSellPriceInUnderlying: BigNumber;
}

export interface LPShare extends FixedTermToken {
  kind: "lpshare";
  totalSellPriceInUnderlying: BigNumber | undefined;
}

export type Position = Zero | Claim;

export interface Pool {
  id: string;
  address: string;
  target: {
    name: string;
    address: string;
  };
  underlying: {
    name: string;
    address: string;
  };
  series: SeriesInitialized;
  tvl?: BigNumber;
}
