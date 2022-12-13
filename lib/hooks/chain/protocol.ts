import { getGuarded } from "@/lib/api/chain";
import useSWR, { SWRResponse } from "swr";

interface ProtocolState {
  guarded: boolean;
}

export function useProtocolState(): SWRResponse<ProtocolState> & Partial<ProtocolState> {
  const response = useSWR<ProtocolState>(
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
