import { chainApi } from "@/lib/api";
import { THIRTY_SECONDS } from "@/lib/constants";
import log from "@/lib/logger";
import { AdapterMeta } from "@/types/models";
import useSWR, { SWRResponse } from "swr";

export function useAdapters(): { adapters?: AdapterMeta[] } & SWRResponse<AdapterMeta[]> {
  const response = useSWR("adapters", chainApi.getAllAdapters);

  if (response.error) log.error(response.error);

  return {
    adapters: response.data,
    ...response,
  };
}
