import { chainApi } from "@/lib/api";
import { Duration } from "@/lib/dayjs";
import useSWR, { SWRResponse } from "swr";

interface SenseState {
  guarded: boolean;
  permissionless: boolean;
  settlementWindow: Duration;
}

export function useSenseState(): SWRResponse<SenseState> & Partial<SenseState> {
  const response = useSWR<SenseState>(
    "protocol",
    async () => {
      const [guarded, permissionless, settlementWindow] = await Promise.all([
        chainApi.getGuarded(),
        chainApi.getPermissionlessMode(),
        chainApi.getSettlementWindow(),
      ]);
      return {
        guarded,
        permissionless,
        settlementWindow,
      };
    },
    { revalidateOnFocus: false }
  );

  return {
    ...response.data,
    ...response,
  };
}
