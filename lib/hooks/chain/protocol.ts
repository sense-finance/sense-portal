import { chainApi } from "@/lib/api";
import useSWR, { SWRResponse } from "swr";

interface SenseState {
  guarded: boolean;
  permissionless: boolean;
}

export function useSenseState(): SWRResponse<SenseState> & Partial<SenseState> {
  const response = useSWR<SenseState>(
    "protocol",
    async () => {
      const [guarded, permissionless] = await Promise.all([
        chainApi.getGuarded(),
        chainApi.getPermissionlessMode(),
      ]);
      return {
        guarded,
        permissionless: true,
      };
    },
    { revalidateOnFocus: false }
  );

  return {
    ...response.data,
    ...response,
  };
}
