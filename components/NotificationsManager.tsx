import { useEffect, useRef } from "react";
import { Toaster, toast } from "react-hot-toast";

import useTransactionsStore, { transactionsSelectors } from "@/stores/transactions";
import { TxStatus } from "@/types/transaction";
import { TEN_SECONDS_MS } from "@/lib/constants";

type TxID = string;
type ToastID = string;

function useTxObserver(): void {
  const pendingToastsRef = useRef(new Map<TxID, ToastID>());

  useEffect(
    () =>
      useTransactionsStore.subscribe((state, previousState) => {
        const txs = state.transactions;
        const prevTxs = previousState.transactions;

        // A tx status changed.
        if (txs.length === prevTxs.length) {
          for (const [txId, toastId] of pendingToastsRef.current.entries()) {
            const tx = transactionsSelectors.getTransaction(state, txId);

            if (tx.status === TxStatus.Mined) {
              toast.success(`${tx.message} successfully mined.`, { id: toastId });
            } else if (tx.status === TxStatus.Error) {
              toast.error(`${tx.message} failed.`, { id: toastId });
            }

            if (![TxStatus.Initialized, TxStatus.Pending].includes(tx.status)) {
              pendingToastsRef.current.delete(txId);
            }
          }
          // A new transaction was added.
        } else {
          const tx = txs[txs.length - 1];
          if (tx && !pendingToastsRef.current.has(tx.id)) {
            if (tx.status === TxStatus.Mined) {
              toast.success(`${tx.message} successfully mined.`);
            } else if (tx.status === TxStatus.Error) {
              toast.error(`${tx.message} failed.`);
            } else {
              const toastId = toast.loading("Pending...");
              pendingToastsRef.current.set(tx.id, toastId);
            }
          }
        }
      }),
    []
  );
}

// const pendingToastsRef = useRef([new Map<TX, ToastID>()]);

export default function NotificationsManager(): JSX.Element {
  useTxObserver();

  return (
    <Toaster
      position="top-right"
      toastOptions={{
        success: {
          duration: TEN_SECONDS_MS,
        },
        error: {
          duration: TEN_SECONDS_MS,
        },
      }}
    />
  );
}
