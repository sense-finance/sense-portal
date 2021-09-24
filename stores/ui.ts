import create from "zustand";

type Store = {
  ratesTableFilters: { [filterType in "protocol" | "underlying"]: string };
  setRatesTableFilter: (name: string, value: string) => void;
};

const useUIStore = create<Store>((set, get) => ({
  ratesTableFilters: { protocol: "default", underlying: "default" },

  setRatesTableFilter: (filterType: "protocol" | "underlying", value: string) => {
    set({ ratesTableFilters: { ...get().ratesTableFilters, [filterType]: value } });
  },
}));

export default useUIStore;
