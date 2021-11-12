import create from "zustand";

type Store = {
  ratesTableFilters: { protocol: string; underlying: string; senseOnly: boolean };
  setSenseOnly: (value: boolean) => void;
  setRatesTableFilter: (name: string, value: string) => void;
};

const useUIStore = create<Store>((set, get) => ({
  ratesTableFilters: { protocol: "default", underlying: "default", senseOnly: false },

  setSenseOnly: (value: boolean) => {
    set({ ratesTableFilters: { ...get().ratesTableFilters, senseOnly: value } });
  },

  setRatesTableFilter: (filterType: "protocol" | "underlying", value: string) => {
    set({ ratesTableFilters: { ...get().ratesTableFilters, [filterType]: value } });
  },
}));

export default useUIStore;
