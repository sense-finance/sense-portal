import { chainApi } from "@/lib/api";
import log from "@/lib/logger";
import useSWR from "swr";

export function useAdapters() {
  const response = useSWR("adapters", chainApi.getAllAdapters);

  if (response.error) log.error(response.error);

  return {
    adapters: response.data,
    ...response,
  };
}
