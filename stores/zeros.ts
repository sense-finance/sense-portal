import create from 'zustand';
import Zero from '../types/zero';

type Store = {
  zeroInCart: Zero | null;
  addToCart: (zero: Zero) => void;
  removeFromCart: (zero: Zero) => void;
};

const useZerosStore = create<Store>((set) => ({
  zeroInCart: null,

  addToCart: (zero: Zero) => {
    set({ zeroInCart: zero });
  },

  removeFromCart: (zero: Zero) => {
    set({ zeroInCart: null });
  },
}));

export default useZerosStore;
