import dayjs from "dayjs";
import BigNumber from "bignumber.js";
import { SeriesInitialized } from "./series";

export type Token = {
  balance: BigNumber;
  target: string;
  maturity: dayjs.Dayjs;
  series: SeriesInitialized;
  address: string;
  underlying: string;
};

export type Zero = Token & {
  kind: "zero";
  impliedRate: BigNumber;
  apy?: number;
};

export type Claim = Token & {
  kind: "claim";
  impliedRate: BigNumber;
  apy?: number;
};

export type Position = Zero | Claim;
