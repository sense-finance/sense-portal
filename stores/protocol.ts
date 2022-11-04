import create from "zustand";
import { chainApi } from "@/lib/api";
import { useEffect } from "react";

type ProtocolStore = {
  guarded: boolean;
  permissionless: boolean;
  fetchGuarded: () => Promise<void>;
  fetchPermissionless: () => void;
};

export const useProtocolStore = create<ProtocolStore>((set) => ({
  guarded: false,
  permissionless: false,
  fetchGuarded: async () => {
    set({ guarded: await chainApi.getGuarded() });
  },
  fetchPermissionless: async () => {
    set({ permissionless: await chainApi.getPermissionlessMode() });
  },
}));

const guardedSelector = (state: ProtocolStore) => state.fetchGuarded;
const permissionlessSelector = (state: ProtocolStore) => state.fetchPermissionless;

export function useFetchProtocolState(): void {
  const fetchGuarded = useProtocolStore(guardedSelector);
  const fetchPermissionless = useProtocolStore(permissionlessSelector);

  useEffect(() => {
    fetchGuarded();
    fetchPermissionless();
  }, [fetchGuarded, fetchPermissionless]);
}

export default useProtocolStore;
