import create from "zustand";
import type { JsonRpcSigner } from "@ethersproject/providers";

import { Account } from "@/types/models";

// TODO do we need the address type (eg metamask) in here?
// TODO are we listening to account changes correctly?
type Store = {
  currentAccount?: Account;
  signer?: JsonRpcSigner;
  connectAccount: (account: Account, signer: JsonRpcSigner) => void;
  disconnectAccount: () => void;
};

const useAccountsStore = create<Store>((set) => ({
  currentAccount: undefined,
  signer: undefined,

  connectAccount: (account, signer) => {
    set({ currentAccount: account, signer });
  },

  // explicitly setting this as `undefined` is an anti-pattern, but it's only a bandaid
  disconnectAccount: () => {
    set({ currentAccount: undefined, signer: undefined });
  },
}));

// if we are on the browser start listening for account changes as soon as possible
export default useAccountsStore;
