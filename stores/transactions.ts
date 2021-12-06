import create from "zustand";
import invariant from "tiny-invariant";
import { v4 as uuidv4 } from "uuid";

import useAccountsStore from "@/stores/accounts";
import TX, { TxStatus, TXMined, TXPending, TXInitialized, TXError } from "@/types/transaction";

export const TX_NOT_ENOUGH_FUNDS = "Sender doesn't have enough funds to send tx";

export function parseTxError(_error): string {
  const error = _error.message ? _error.message : _error;
  return error.includes("sender doesn't have enough funds") ? TX_NOT_ENOUGH_FUNDS : error;
}

type Hooks = {
  pending?: (txHash: string) => void;
  mined?: (txId: string, txHash: string) => void;
  error?: (error?: unknown) => void;
  finally?: (txId: string) => void;
};

type Store = {
  transactions: TX[];
  initTx: (txId: string, from: string, message: string | null | React.ReactElement) => void;
  setMessage: (txId: string, message: string | null) => void;
  setPending: (txId: string, hash: string) => void;
  setMined: (txId: string) => void;
  setError: (txId: string, message: string | null, error?: { message: string }) => void;
  track: (txCreator: () => any, message?: string | React.ReactElement, error?: string, hooks?: Hooks) => any;
};

const useTransactionsStore = create<Store>((set, get) => ({
  transactions: [],

  initTx: (txId, from, message) => {
    const status = TxStatus.Initialized;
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
    const status = TxStatus.Pending;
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
    const status = TxStatus.Mined;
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

  setError: (txId, message, error) => {
    const status = TxStatus.Error;
    set(({ transactions }) => {
      const transactionIndex = transactions.findIndex((tx) => tx.id === txId);
      invariant(transactionIndex >= 0, `Unable to find tx id ${txId}`);
      const prevState = transactions[transactionIndex] as TX;
      const nextState: TXError = {
        ...prevState,
        status,
        message,
        error: error?.message ? parseTxError(error.message) : null,
        errorType: transactions[transactionIndex].hash ? "failed" : "not sent",
      };

      transactions[transactionIndex] = nextState;

      return { transactions };
    });
  },

  track: async (txCreator, message = "", error = "", hooks = {}) => {
    const tx = txCreator();
    const txId = uuidv4();

    const { currentAccount } = useAccountsStore.getState();
    invariant(currentAccount !== undefined, "Failed to determine tx sender");

    get().initTx(txId, currentAccount.address, message);

    async function manageTx() {
      try {
        const receipt = await tx;
        get().setPending(txId, tx.transactionHash);
        if (hooks.pending) hooks.pending(tx.transactionHash);

        try {
          await receipt.wait();
          get().setMined(txId);
          if (hooks.mined) hooks.mined(txId, tx.transactionHash);
        } catch (err) {
          get().setError(txId, error, err);
          if (hooks.error) hooks.error(err);
        }
      } catch (err) {
        get().setError(txId, error, err);
        if (hooks.error) hooks.error(err);
      }
      if (hooks.finally) hooks.finally(txId);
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
