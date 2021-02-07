import create from 'zustand';

import Account from '../types/account';

// TODO do we need the address type (eg metamask) in here?
type Store = {
  currentAccount?: Account;
  setAccount: (account: Account) => void;
  disconnectAccount: () => void;
};

const useAccountsStore = create<Store>((set) => ({
  currentAccount: undefined,

  setAccount: (account: Account) => {
    set({ currentAccount: account });
  },

  // explicitly setting this as `undefined` is an anti-pattern, but it's only a bandaid until
  // disconnect functionality is added to dai.js
  disconnectAccount: async () => {
    set({ currentAccount: undefined });
  },
}));

// if we are on the browser start listening for account changes as soon as possible
// if (typeof window !== "undefined") {
//   accountsApi.getState().addAccountsListener();
// }
export default useAccountsStore;
