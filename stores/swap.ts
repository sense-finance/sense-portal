import create from 'zustand';

type Store = {
  swaps: { [key: string]: { from: { name: string; value: string }; to: { name: string; value: string } } };
};

const useSwapStore = create<Store>((set, get) => ({
  swaps: {},
}));

export default useSwapStore;
