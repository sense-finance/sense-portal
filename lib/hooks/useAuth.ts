import useSWR from "swr";
import { stringifyUrl } from "query-string";

import { SWRResponse } from "@/types/utils";

interface BetaUserAddressesResponse extends SWRResponse<string[]> {
  isBetaUser: boolean | undefined;
}

export default function useAuth(userAddress?: string): BetaUserAddressesResponse {
  const response = useSWR<string[]>(userAddress ? stringifyUrl({ url: `/api/v0.1/auth/addresses` }) : null);

  const isBetaUser = response.data && !!userAddress && response.data.includes(userAddress);

  return {
    isBetaUser,
    isPending: !response.error && !response.data,
    ...response,
  };
}
