import { useEffect } from "react";
import { Toaster, toast } from "react-hot-toast";

import useTransactionsStore from "@/stores/transactions";
import { TxStatus } from "@/types/transaction";
import { TEN_SECONDS_MS } from "@/lib/constants";

function useTxObserver(): void {
  useEffect(
    () =>
      useTransactionsStore.subscribe((state, previousState) => {
        const transactions = state.transactions;
        if (transactions.length !== previousState.transactions.length) {
          const txIdx = transactions.length - 1;

          toast.promise(
            new Promise((resolve, reject) => {
              const pollState = () => {
                const transactions = useTransactionsStore.getState().transactions;
                const tx = transactions[txIdx];

                if (tx.status === TxStatus.Mined) {
                  return resolve(`${tx.message} successfully mined.`);
                } else if (tx.status === TxStatus.Error) {
                  return reject(`${tx.message} failed.`);
                } else {
                  setTimeout(pollState, 1000);
                }
              };

              pollState();
            }),
            {
              loading: "Pending...",
              success: "Success",
              error: "Failed!",
            }
          );
        }
      }),
    []
  );
}

export default function NotificationsManager(): JSX.Element {
  useTxObserver();

  return (
    <Toaster
      position="top-right"
      toastOptions={{
        duration: TEN_SECONDS_MS,
      }}
    />
  );
}
