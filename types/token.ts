import dayjs from "dayjs";
import BigNumber from "bignumber.js";

export type Token = {
  balance: BigNumber;
  target: string;
  maturity: dayjs.Dayjs;
};

// export type StrippedToken = Token & {
//   impliedRate: number;
//   maturity: dayjs.Dayjs;
//   profit: number;
// };

export type Zero = Token & {
  kind: "zero";
  impliedRate: BigNumber;
};

export type Claim = Token & {
  kind: "claim";
  apy?: number;
};

export type Position = Zero | Claim;
