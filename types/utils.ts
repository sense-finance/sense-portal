import { SWRResponse as _SWRResponse } from "swr";

export type URLParam = string | string[] | undefined;

export type SWRResponse<Data, Error = unknown> = {
  isPending: boolean;
} & _SWRResponse<Data, Error>;

export enum ZeroActionName {
  Lend = "Lend",
  Sell = "Sell",
  Redeem = "Redeem",
  Migrate = "Migrate",
}

export enum ClaimActionName {
  Collect = "Collect",
  Sell = "Sell",
}
