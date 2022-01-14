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

export interface FixedRate {
  series: SeriesInitialized;
  targetName: string;
  impliedRate: BigNumber;
}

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
  costBasis: BigNumber;
  // The current worth of FixedTermToken in underlying
  position: BigNumber;
}

export interface Zero extends FixedTermToken {
  kind: "zero";
  profitAndLoss: BigNumber;
  futurePosition: BigNumber;
  // This may be used again in the future.
  // breakEvenApy: BigNumber;
}

export interface Claim extends FixedTermToken {
  kind: "claim";
  profitAndLoss: BigNumber;
  futurePosition: BigNumber;
  // This may be used again in the future.
  // breakEvenApy: BigNumber;
  accruedPastYield: BigNumber;
  accruedYieldInTarget?: BigNumber;
  accruedYieldInUnderlying?: BigNumber;
}

export interface LPShare extends FixedTermToken {
  kind: "lpshare";
  // Relative contribution to Space liquidity
  share: BigNumber;
  profitAndLoss: BigNumber | undefined;
  pool: Pool;
}

export type Position = Zero | Claim | LPShare;
export type Kind = Position["kind"];

export interface Pool {
  id: string;
  address: string;
  target: {
    name: string;
    address: string;
    balance: BigNumber;
  };
  zero: {
    address: string;
    balance: BigNumber;
  };
  underlying: {
    name: string;
    address: string;
  };
  series: SeriesInitialized;
  tvl?: BigNumber;
}
