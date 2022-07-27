import { SWRResponse } from "swr";

export type ApiResponse<ResultType, AttrName extends string> = SWRResponse<ResultType> & {
  [key in AttrName]?: ResultType;
};
