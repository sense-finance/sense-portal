import create from 'zustand';

import Account from '../types/account';

type Store = {
  openZeroAssetCards: { [name: string]: boolean };
  setZeroAssetCard: (name: string, isOpen: boolean) => void;
};

const useUIStore = create<Store>((set, get) => ({
  openZeroAssetCards: {},

  setZeroAssetCard: (name: string, isOpen: boolean) => {
    set({ openZeroAssetCards: { ...get().openZeroAssetCards, [name]: isOpen } });
  },
}));

export default useUIStore;
