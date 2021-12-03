/** @jsxImportSource theme-ui */
import { useEffect, useRef } from "react";
import { Toaster, toast } from "react-hot-toast";
import { ToastType } from "react-hot-toast/dist/core/types";
import { Flex, Text, Close } from "theme-ui";

import useTransactionsStore, { transactionsSelectors } from "@/stores/transactions";
import { TxStatus } from "@/types/transaction";
import { lighten } from "@theme-ui/color";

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
              toast.success(tx.message, { id: toastId });
              pendingToastsRef.current.delete(txId);
            } else if (tx.status === TxStatus.Error) {
              toast.error(tx.message, { id: toastId });
              pendingToastsRef.current.delete(txId);
            }
          }
          // A new transaction was added.
        } else {
          const tx = txs[txs.length - 1];
          if (tx.status === TxStatus.Error) {
            toast.error(tx.message);
          } else {
            const toastId = toast.loading("Pending...");
            pendingToastsRef.current.set(tx.id, toastId);
          }
        }
      }),
    []
  );
}

function getToastTitle(type: ToastType): string {
  switch (type) {
    case "success":
      return "Transaction mined!";
    case "loading":
      return "Pending...";
    default:
      return "Something went wrong!";
  }
}

export default function NotificationsManager(): JSX.Element {
  useTxObserver();

  return (
    <Toaster
      position="top-right"
      toastOptions={{
        duration: Infinity,
        success: {
          icon: (
            <svg width="101" height="102" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path
                d="M50.5 6.111a44.889 44.889 0 1 0 0 89.778 44.889 44.889 0 0 0 0-89.778Zm0 84.167a39.278 39.278 0 1 1 0-78.555 39.278 39.278 0 0 1 0 78.555Z"
                fill="#58BD7D"
              />
              <path
                d="M78.557 34.446a2.806 2.806 0 0 0-3.956 0L43.46 65.448 26.626 48.614a2.848 2.848 0 1 0-4.18 3.872L43.46 73.443 78.557 38.43a2.807 2.807 0 0 0 0-3.984Z"
                fill="#58BD7D"
              />
            </svg>
          ),
        },
      }}
    >
      {(t) => (
        <Flex
          sx={{
            position: "relative",
            borderRadius: "roundish",
            flexBasis: "57rem",
            alignItems: "center",
            backgroundColor: "background",
            boxShadow: "lightPrimary",
            p: 6,
          }}
        >
          {t.icon}

          <Flex
            px={5}
            pb={2}
            sx={{
              flex: 1,
              flexDirection: "column",
              justifyContent: "space-between",
              height: "100%",
            }}
          >
            <Text as="h4" sx={{ fontSize: 3 }}>
              {getToastTitle(t.type)}
            </Text>
            <Text>{t.message}</Text>
          </Flex>
          {t.type !== "loading" && (
            <div
              sx={{
                position: "absolute",
                top: 0,
                right: 0,
              }}
            >
              <Close
                aria-label="close"
                sx={{ m: 2, "&:hover": { color: lighten("text", 0.2), cursor: "pointer" } }}
                onClick={() => toast.dismiss(t.id)}
              />
            </div>
          )}
        </Flex>
      )}
    </Toaster>
  );
}
