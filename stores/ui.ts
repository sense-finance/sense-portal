import create from "zustand";

type Store = {
  ratesTableFilters: { protocol: string; underlying: string; inWalletOnly: boolean };
  setInWalletOnly: (value: boolean) => void;
  setRatesTableFilter: (name: string, value: string) => void;
};

const useUIStore = create<Store>((set, get) => ({
  ratesTableFilters: { protocol: "default", underlying: "default", inWalletOnly: false },

  setInWalletOnly: (value: boolean) => {
    set({ ratesTableFilters: { ...get().ratesTableFilters, inWalletOnly: value } });
  },

  setRatesTableFilter: (filterType: "protocol" | "underlying", value: string) => {
    set({ ratesTableFilters: { ...get().ratesTableFilters, [filterType]: value } });
  },
}));

export default useUIStore;
