/** @jsxImportSource theme-ui */
import { useEffect, useRef } from "react";
import { Toaster, toast } from "react-hot-toast";
import { ToastType } from "react-hot-toast/dist/core/types";
import { Flex, Text, Close, Spinner } from "theme-ui";

import useTransactionsStore, { transactionsSelectors } from "@/stores/transactions";
import { TxStatus } from "@/types/transaction";
import { lighten } from "@theme-ui/color";
import { TEN_SECONDS_MS, THIRTY_SECONDS } from "@/lib/constants";
import globalLog from "@/lib/logger";
import { motion } from "framer-motion";

const log = globalLog.getLogger("NotificationsManager.tsx");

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
            const toastId = toast.loading(null); // Trick to make the title center itself.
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

export function SuccessIndicator(): JSX.Element {
  return (
    <motion.svg
      initial={false}
      width="79"
      height="79"
      viewBox="0 0 79 79"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <motion.path
        d="M39.7246 3.47656C19.9269 3.47656 3.72461 19.6789 3.72461 39.4766C3.72461 59.2735 19.9269 75.4766 39.7246 75.4766C59.5215 75.4766 75.7246 59.2735 75.7246 39.4766C75.7246 30.9031 72.6859 23.0033 67.632 16.802C61.0165 8.68456 50.9481 3.47656 39.7246 3.47656Z"
        stroke="#45A6FF"
        strokeWidth="6"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        exit={{ pathLength: 0 }}
        transition={{ duration: 0.75 }}
      />
      <motion.path
        d="M26.5645 41.0262L35.0806 49.5423L54.4354 30.1875"
        stroke="#45A6FF"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        exit={{ pathLength: 0 }}
        transition={{ duration: 0.75 }}
      />
    </motion.svg>
  );
}

export function ErrorIndicator(): JSX.Element {
  return (
    <motion.svg
      initial={false}
      width="79"
      height="79"
      viewBox="0 0 79 79"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <motion.path
        d="M39.2148 3.95312C19.4172 3.95312 3.21484 20.1554 3.21484 39.9531C3.21484 59.75 19.4172 75.9531 39.2148 75.9531C59.0117 75.9531 75.2148 59.75 75.2148 39.9531C75.2148 20.1554 59.0117 3.95312 39.2148 3.95312Z"
        stroke="#45A6FF"
        strokeWidth="6"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        exit={{ pathLength: 0 }}
        transition={{ duration: 0.75 }}
      />
      <motion.path
        d="M29.5371 50.4103L49.6661 30.2812"
        stroke="#45A6FF"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        exit={{ pathLength: 0 }}
        transition={{ duration: 0.75 }}
      />
      <motion.path
        d="M49.6645 50.4068C49.6645 50.4068 39.2447 39.9483 29.6602 30.3281"
        stroke="#45A6FF"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        exit={{ pathLength: 0 }}
        transition={{ duration: 0.75 }}
      />
    </motion.svg>
  );
}

export default function NotificationsManager(): JSX.Element {
  useTxObserver();

  return (
    <Toaster
      position="top-right"
      gutter={5}
      toastOptions={{
        duration: TEN_SECONDS_MS,
        success: { icon: <SuccessIndicator /> },
        error: { icon: <ErrorIndicator /> },
        loading: { icon: <Spinner size={79} />, duration: Infinity },
      }}
    >
      {(t) => {
        log.debug("Toast received:", t);

        return (
          <Flex
            sx={{
              position: "relative",
              borderRadius: "roundish",
              flexBasis: "57rem",
              alignItems: "center",
              backgroundColor: "background",
              boxShadow: "lightPrimary",
              p: 5,
            }}
          >
            {t.icon}

            <Flex
              px={5}
              sx={{
                flex: 1,
                flexDirection: "column",
                justifyContent: t.message ? "space-between" : "center",
                height: "100%",
              }}
            >
              <Text as="h4" sx={{ fontSize: 3 }}>
                {getToastTitle(t.type)}
              </Text>
              {typeof t.message === "string" ? <Text>{t.message}</Text> : t.message}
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
        );
      }}
    </Toaster>
  );
}
