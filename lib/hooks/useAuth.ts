import useSWR from "swr";

import { SWRResponse } from "@/types/utils";

interface BetaUserAddressesResponse extends SWRResponse<{ isAuthenticated: boolean }> {
  isBetaUser: boolean | undefined;
}

export default function useAuth(userAddress?: string): BetaUserAddressesResponse {
  const response = useSWR<{ isAuthenticated: boolean }>(
    userAddress ? `auth/${userAddress}` : `auth`,
    async () => {
      if (!userAddress) return { isAuthenticated: false };
      const res = await fetch(`/api/v0.1/auth/beta`, { method: "POST", body: userAddress });
      const json = await res.json();
      return { isAuthenticated: json };
    }
  );

  return {
    isBetaUser: response.data?.isAuthenticated,
    isPending: !response.error && !response.data,
    ...response,
  };
}
