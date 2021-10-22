import create from "zustand";
import { ethers } from "ethers";

import Account from "../types/account";

// TODO do we need the address type (eg metamask) in here?
// TODO are we listeneing to account changes correctly?
type Store = {
  currentAccount?: Account;
  signer?: ethers.Signer;
  setAccount: (account: Account, signer: ethers.Signer) => void;
  disconnectAccount: () => void;
};

const useAccountsStore = create<Store>((set) => ({
  currentAccount: undefined,
  signer: undefined,

  setAccount: (account, signer) => {
    set({ currentAccount: account, signer });
  },

  // explicitly setting this as `undefined` is an anti-pattern, but it's only a bandaid
  disconnectAccount: () => {
    set({ currentAccount: undefined, signer: undefined });
  },
}));

// if we are on the browser start listening for account changes as soon as possible
export default useAccountsStore;
