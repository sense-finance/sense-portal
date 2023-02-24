import { chainApi } from "@/lib/api";
import log from "@/lib/logger";
import { AdapterMeta } from "@/types/models";
import useSWR, { SWRResponse } from "swr";

export function useAdapters(): { adapters?: AdapterMeta[] } & SWRResponse<AdapterMeta[]> {
  const response = useSWR("adapters", chainApi.getAllRLVAdapters);

  if (response.error) log.error(response.error);

  return {
    adapters: response.data,
    ...response,
  };
}
