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
  series: SeriesWithPool;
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
  underlying: string;
  targetName: string;
  underlyingName: string;
  decimals: number;
  issuanceFee: BigNumber;
  scaleAtMaturity?: BigNumber;
};

export interface Pool {
  poolId: string;
  address: string;
  decimals: number;
}

export type SeriesWithPool = SeriesInitialized & {
  pool: Pool;
};

export type Timeseries = [string, number, number | null][]; // [ISO date string, rate, market cap][]

export interface Token {
  balance: BigNumber;
  address: string;
}

export interface FixedTermToken extends Token {
  series: SeriesWithPool;
  apy?: number;
  costBasis: BigNumber;
  // The current worth of FixedTermToken in underlying
  position: BigNumber;
}

export interface Zero extends FixedTermToken {
  kind: "zero";
  impliedApy: BigNumber;
  profitAndLoss: BigNumber;
  futurePosition: BigNumber;
  // This may be used again in the future.
  // breakEvenApy: BigNumber;
}

export interface Claim extends FixedTermToken {
  kind: "claim";
  impliedApy: BigNumber;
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
  poolApy: BigNumber;
  poolTvl: BigNumber;
  profitAndLoss: BigNumber | undefined;
}

export type Position = Zero | Claim | LPShare;
export type Kind = Position["kind"];
