/** @jsxImportSource theme-ui */
import { useEffect, useRef, useState } from "react";
import { Toaster, toast } from "react-hot-toast";
import { Toast, ToastType } from "react-hot-toast/dist/core/types";
import { Box, Flex, Text, Close, Spinner, useThemeUI } from "theme-ui";

import useTransactionsStore, { transactionsSelectors } from "@/stores/transactions";
import TX, { TxStatus } from "@/types/transaction";
import { TEN_SECONDS_MS } from "@/lib/constants";
import globalLog from "@/lib/logger";
import { motion } from "framer-motion";
import { renderMsgWithPortfolioLink, renderMsgWithTooltip } from "@/lib/notification-utils";
import { dayjs } from "@/lib/dayjs";
import ExternalLink from "@/components/ExternalLink";
import { getEtherscanLink } from "@/lib/utils";
import { getNetwork } from "@/lib/network";
import { useErrorHandler } from "react-error-boundary";

const log = globalLog.getLogger("NotificationsManager.tsx");

type TxID = string;
type ToastID = string;

const PORTFOLIO_KEYWORDS = ["swap", "liquidity"];
const NOTIFICATION_DURATION = TEN_SECONDS_MS;

function shouldShowPortfolioLink(tx: TX): boolean {
  return PORTFOLIO_KEYWORDS.some((keyword) => tx?.message?.toLowerCase().includes(keyword));
}

function useTxObserver(): Map<ToastID, TxID> {
  const pendingToastsRef = useRef(new Map<TxID, ToastID>());
  const toastToTxRef = useRef(new Map<ToastID, TxID>());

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
              const message = shouldShowPortfolioLink(tx)
                ? renderMsgWithPortfolioLink(tx.message)
                : tx.message;
              toast.success(message, { id: toastId });
              pendingToastsRef.current.delete(txId);
            } else if (tx.status === TxStatus.Error) {
              const error = renderMsgWithTooltip(tx.message, tx.error);
              toast.error(error, { id: toastId });
              pendingToastsRef.current.delete(txId);
            }
          }
          // A new transaction was added.
        } else {
          const tx = txs[txs.length - 1];
          if (tx.status === TxStatus.Error) {
            toast.error(tx.message);
          } else {
            const toastId = toast.loading(""); // Trick to make the title center itself.
            pendingToastsRef.current.set(tx.id, toastId);
            toastToTxRef.current.set(toastId, tx.id);
          }
        }
      }),
    []
  );

  return toastToTxRef.current;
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
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <motion.path
        d="M16.3828 8.27344H15.2836C15.0445 8.27344 14.8172 8.38828 14.6766 8.58516L10.9922 13.6945L9.32343 11.3789C9.1828 11.1844 8.9578 11.0672 8.7164 11.0672H7.61718C7.46484 11.0672 7.37577 11.2406 7.46484 11.3648L10.3851 15.4148C10.4541 15.5111 10.5451 15.5896 10.6504 15.6437C10.7558 15.6978 10.8726 15.7261 10.991 15.7261C11.1095 15.7261 11.2262 15.6978 11.3316 15.6437C11.4369 15.5896 11.5279 15.5111 11.5969 15.4148L16.5328 8.57109C16.6242 8.44688 16.5351 8.27344 16.3828 8.27344V8.27344Z"
        sx={{ fill: "success" }}
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        exit={{ pathLength: 0 }}
        transition={{ duration: 2 }}
      />
      <motion.path
        d="M12 1.5C6.20156 1.5 1.5 6.20156 1.5 12C1.5 17.7984 6.20156 22.5 12 22.5C17.7984 22.5 22.5 17.7984 22.5 12C22.5 6.20156 17.7984 1.5 12 1.5ZM12 20.7188C7.18594 20.7188 3.28125 16.8141 3.28125 12C3.28125 7.18594 7.18594 3.28125 12 3.28125C16.8141 3.28125 20.7188 7.18594 20.7188 12C20.7188 16.8141 16.8141 20.7188 12 20.7188Z"
        sx={{ fill: "success" }}
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        exit={{ pathLength: 0 }}
        transition={{ duration: 2 }}
      />
    </motion.svg>
  );
}

export function ErrorIndicator(): JSX.Element {
  return (
    <motion.svg
      initial={false}
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <motion.path
        d="M12 20C7.589 20 4 16.411 4 12C4 7.589 7.589 4 12 4C16.411 4 20 7.589 20 12C20 16.411 16.411 20 12 20M12 2C6.477 2 2 6.477 2 12C2 17.523 6.477 22 12 22C17.522 22 22 17.523 22 12C22 6.477 17.522 2 12 2Z"
        sx={{ fill: "error" }}
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        exit={{ pathLength: 0 }}
        transition={{ duration: 2 }}
      />
      <motion.path
        d="M15.18 15.89L12 12.705L8.81999 15.89L8.10999 15.18L11.295 12L8.10999 8.81999L8.81999 8.10999L12 11.295L15.18 8.11499L15.885 8.81999L12.705 12L15.885 15.18L15.18 15.89Z"
        sx={{ fill: "error" }}
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        exit={{ pathLength: 0 }}
        transition={{ duration: 2 }}
      />
    </motion.svg>
  );
}

interface TxToast {
  t: Toast;
  toastToTx: Map<ToastID, TxID>;
}

function ToastCard({ t, toastToTx }: TxToast): JSX.Element {
  const [isPaused, setIsPaused] = useState(false);
  const progressBar = useRef<HTMLDivElement>(null);

  const handleMouseEnter = () => {
    setIsPaused(true);
  };
  const handleMouseLeave = () => {
    setIsPaused(false);
  };

  const txID = toastToTx.get(t.id);
  const transactions = useTransactionsStore((state) => state.transactions);
  const tx = transactions.find((tx) => tx.id === txID);

  const durationLeft =
    (Number.isNaN(t.duration) ? 0 : t.duration ?? 0) + t.pauseDuration - (dayjs().valueOf() - t.createdAt);
  const width = (durationLeft * 100) / (Number.isNaN(t.duration) ? 1 : t.duration ?? 1);
  const w = Number.isNaN(width) ? 100 : width;

  return (
    <Box
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      sx={{
        position: "relative",
        overflow: "hidden",
        minWidth: "33rem",
        borderRadius: "roundish",
        backgroundColor: "background",
        boxShadow: "lightPrimary",
        px: 3,
        py: 2,
      }}
    >
      <Flex sx={{ justifyContent: "space-between" }}>
        <Flex sx={{ alignItems: "center" }}>
          {t.icon}
          <Text as="h4" sx={{ pl: 3, fontSize: 2, fontFamily: "heading", color: "text", fontWeight: 500 }}>
            {t.type === "success" && tx && tx.hash ? (
              <ExternalLink
                href={getEtherscanLink(getNetwork(), tx.hash, "transaction")}
                sx={{
                  pl: 1,
                  color: "primary",
                  textDecoration: "none",
                  "&:hover": {
                    color: "darkerPrimary",
                  },
                }}
              >
                {getToastTitle(t.type)}
              </ExternalLink>
            ) : (
              getToastTitle(t.type)
            )}
          </Text>
        </Flex>
        <Close
          aria-label="close"
          sx={{ p: 0, color: "neutral", "&:hover": { color: "mutedNeutral", cursor: "pointer" } }}
          onClick={() => toast.remove(t.id)}
        />
      </Flex>
      {t.message && (
        <Box pt={1} pl={6} pr={4}>
          {typeof t.message === "string" ? (
            <Text sx={{ color: "mutedNeutral" }}>{t.message}</Text>
          ) : typeof t.message === "function" ? (
            t.message(t)
          ) : (
            t.message
          )}
        </Box>
      )}
      {t.type !== "loading" &&
        durationLeft > 0 &&
        (isPaused ? (
          <div
            sx={{
              position: "absolute",
              bottom: 0,
              left: 0,
              right: 0,
              backgroundColor: "mutedNeutral",
              height: "0.3rem",
              width: progressBar.current?.style?.width,
            }}
          />
        ) : (
          <motion.div
            ref={progressBar}
            sx={{
              position: "absolute",
              bottom: 0,
              left: 0,
              right: 0,
              backgroundColor: "mutedNeutral",
              height: "0.3rem",
            }}
            initial={{ width: `${w}%` }}
            animate={{ width: "0%" }}
            transition={{ duration: durationLeft / 1000, type: "tween", ease: "linear" }}
          />
        ))}
    </Box>
  );
}

export default function NotificationsManager(): JSX.Element {
  const theme = useThemeUI().theme;

  const toastToTx = useTxObserver();

  return (
    <Toaster
      position="bottom-right"
      gutter={36}
      reverseOrder
      toastOptions={{
        duration: NOTIFICATION_DURATION,
        success: { icon: <SuccessIndicator /> },
        error: { icon: <ErrorIndicator /> },
        loading: {
          icon: <Spinner size={24} color={theme?.colors?.warning?.toString()} />,
          duration: Infinity,
        },
      }}
    >
      {(t) => {
        log.debug("Toast received:", t);

        return <ToastCard t={t} toastToTx={toastToTx} />;
      }}
    </Toaster>
  );
}
