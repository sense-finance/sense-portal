import dayjs from "dayjs";
import BigNumber from "bignumber.js";
import { SeriesInitialized } from "./series";

export interface Token {
  balance: BigNumber;
  address: string;
}

export interface FixedTermToken extends Token {
  target: string;
  maturity: dayjs.Dayjs;
  series: SeriesInitialized;
  underlying: string;
  apy?: number;
  impreciseImpliedRate: BigNumber;
}

export type Zero = Token & {
  kind: "zero";
};

export type Claim = Token & {
  kind: "claim";
};

export type Position = Zero | Claim;
