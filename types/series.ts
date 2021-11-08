import { BigNumber } from "bignumber.js";

export type SeriesInitialized = {
  adapter: string;
  maturity: BigNumber;
  zero: string;
  claim: string;
  sponsor: string;
  target: string;
};
