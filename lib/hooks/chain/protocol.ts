import { getGuarded } from "@/lib/api/chain";
import useSWR, { SWRResponse } from "swr";

interface SenseState {
  guarded: boolean;
}

export function useSenseState(): SWRResponse<SenseState> & Partial<SenseState> {
  const response = useSWR<SenseState>(
    "protocol",
    async () => {
      const guarded = await getGuarded();
      return {
        guarded,
      };
    },
    { revalidateOnFocus: false }
  );

  return {
    ...response.data,
    ...response,
  };
}
