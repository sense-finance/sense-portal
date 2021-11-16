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
  impreciseImpliedRate: BigNumber;
};

export type Zero = Token & {
  kind: "zero";
  apy?: number;
};

export type Claim = Token & {
  kind: "claim";
  apy?: number;
};

export type Position = Zero | Claim;
