import useSWR from "swr";

import globalLog from "@/lib/logger";
import { ONE_DAY_MS } from "@/lib/constants";
import { getAllTokens } from "@/lib/api/token";

const log = globalLog.getLogger("useTokens.tsx");

export function useTokens() {
  const response = useSWR("tokens", getAllTokens, { refreshInterval: ONE_DAY_MS });

  if (response.error) log.error(response.error);

  return {
    ...response,
    tokens: response.data,
  };
}
