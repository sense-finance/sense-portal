import { responseInterface } from "swr";

export type URLParam = string | string[] | undefined;

export type SWRResponse<Data, Error = unknown> = {
  isPending: boolean;
} & responseInterface<Data, Error>;
