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
  apy?: number;
  impreciseImpliedRate: BigNumber;
};

export type Zero = Token & {
  kind: "zero";
};

export type Claim = Token & {
  kind: "claim";
};

export type Position = Zero | Claim;
