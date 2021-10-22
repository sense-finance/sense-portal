import create from "zustand";
import invariant from "tiny-invariant";
import { v4 as uuidv4 } from "uuid";

import { parseTxError } from "../lib/errors";
import TX, { TXMined, TXPending, TXInitialized, TXError } from "../types/transaction";
import { ethers } from "ethers";

type Hooks = {
  pending?: (txHash: string) => void;
  mined?: (txId: string, txHash: string) => void;
  error?: () => void;
};

type Store = {
  transactions: TX[];
  initTx: (txId: string, from: string, message: string | null) => void;
  setMessage: (txId: string, message: string | null) => void;
  setPending: (txId: string, hash: string) => void;
  setMined: (txId: string) => void;
  setError: (txId: string, error?: { message: string }) => void;
  track: (txCreator: () => any, message?: string, hooks?: Hooks) => any;
};

const useTransactionsStore = create<Store>((set, get) => ({
  transactions: [],

  initTx: (txId, from, message) => {
    const status = "initialized";
    set({
      transactions: get().transactions.concat([
        {
          from,
          id: txId,
          status,
          message,
          submittedAt: new Date(),
          hash: null,
          error: null,
          errorType: null,
        },
      ]),
    });
  },

  setMessage: (txId, message) => {
    set(({ transactions }) => {
      const transactionIndex = transactions.findIndex((tx) => tx.id === txId);
      invariant(transactionIndex >= 0, `Unable to find tx id ${txId}`);
      const prevState = transactions[transactionIndex];
      const nextState = {
        ...prevState,
        message,
      };
      transactions[transactionIndex] = nextState;
      return { transactions };
    });
  },

  setPending: (txId, hash) => {
    const status = "pending";
    set(({ transactions }) => {
      const transactionIndex = transactions.findIndex((tx) => tx.id === txId);
      invariant(transactionIndex >= 0, `Unable to find tx id ${txId}`);
      const prevState = transactions[transactionIndex] as TXInitialized;
      const nextState: TXPending = {
        ...prevState,
        status,
        hash,
      };

      transactions[transactionIndex] = nextState;
      return { transactions };
    });
  },

  setMined: (txId) => {
    const status = "mined";
    set(({ transactions }) => {
      const transactionIndex = transactions.findIndex((tx) => tx.id === txId);
      invariant(transactionIndex >= 0, `Unable to find tx id ${txId}`);
      const prevState = transactions[transactionIndex] as TXPending;
      const nextState: TXMined = {
        ...prevState,
        status,
      };

      transactions[transactionIndex] = nextState;
      return { transactions };
    });
  },

  setError: (txId, error) => {
    const status = "error";
    set(({ transactions }) => {
      const transactionIndex = transactions.findIndex((tx) => tx.id === txId);
      invariant(transactionIndex >= 0, `Unable to find tx id ${txId}`);
      const prevState = transactions[transactionIndex] as TX;
      const nextState: TXError = {
        ...prevState,
        status,
        error: error?.message ? parseTxError(error.message) : null,
        errorType: transactions[transactionIndex].hash ? "failed" : "not sent",
      };

      transactions[transactionIndex] = nextState;

      return { transactions };
    });
  },

  track: async (txCreator, message = "", hooks = {}) => {
    const tx = txCreator();
    const txId = uuidv4();

    get().initTx(txId, tx.from, message);
    async function manageTx() {
      get().setPending(txId, tx.transactionHash);
      if (hooks.pending) hooks.pending(tx.transactionHash);
      tx.wait()
        .then(() => {
          get().setMined(txId);
          if (hooks.mined) hooks.mined(txId, tx.transactionHash);
        })
        .catch((err) => {
          get().setError(txId, err);
          if (hooks.error) hooks.error();
        });
    }

    manageTx();
    return txId;
  },
}));

const transactionsSelectors = {
  getTransaction: (state, txId): TX => {
    const tx = state.transactions.find((tx) => tx.id === txId);
    invariant(tx, `Unable to find tx id ${txId}`);
    return tx;
  },
};

export default useTransactionsStore;
export { transactionsSelectors };
