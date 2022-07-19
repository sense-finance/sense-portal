/** @jsxImportSource theme-ui */
import { PropsWithChildren, useReducer, useState } from "react";
import { ErrorBoundary as ReactErrorBoundary, FallbackProps } from "react-error-boundary";
import { Flex, Grid, Heading, Text, IconButton, ThemeUIStyleObject } from "theme-ui";
import { motion } from "framer-motion";

import Button from "@/components/Button";
import ExternalLink from "@/components/ExternalLink";
import Tooltip from "@/components/Tooltip";
import Icon from "@/components/Icon";
import { SENSE_DISCORD_SUPPORT_CHANNEL } from "@/lib/constants";
import globalLog from "@/lib/logger";

const log = globalLog.getLogger("ErrorBoundary.tsx");

interface SuccessIndicatorProps {
  sx?: ThemeUIStyleObject;
}

export function SuccessIndicator(props: SuccessIndicatorProps): JSX.Element {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <motion.path
        d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"
        strokeWidth="2"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.5 }}
      />
    </svg>
  );
}

interface CopyToClipboard {
  text: string;
  sx?: ThemeUIStyleObject;
}

function CopyToClipboard({ text, ...props }: CopyToClipboard): JSX.Element {
  const [copied, setCopied] = useState(false);

  const handleClick = async (): Promise<void> => {
    await navigator.clipboard.writeText(text);
    setCopied(true);

    setTimeout(() => {
      setCopied(false);
    }, 3000);
  };

  return copied ? (
    <SuccessIndicator sx={{ color: "success" }} {...props} />
  ) : (
    <Tooltip flex content="Copy to clipboard" side="right" sx={{ p: 2, fontSize: 0 }}>
      <IconButton
        aria-label="Copy to clipboard"
        onClick={handleClick}
        sx={{ m: 0, p: 0, height: "auto", width: "auto" }}
        {...props}
      >
        <Icon name="copy" size={20} sx={{ color: "mutedNeutral" }} />
      </IconButton>
    </Tooltip>
  );
}

export function ErrorFallback({ error, resetErrorBoundary }: FallbackProps): JSX.Element {
  return (
    <Grid
      sx={{
        height: "100%",
        placeItems: "center",
        background: "url(/images/bugs_bg.jpeg)",
        backgroundRepeat: "repeat",
        backgroundSize: "cover",
      }}
    >
      <Heading as="h3" variant="styles.h3">
        Oh no, something went wrong!
      </Heading>

      <Flex sx={{ width: "100%", justifyContent: "center", alignItems: "center", gap: 2 }}>
        <Text sx={{ textAlign: "center", color: "mutedNeutral", maxWidth: "50%" }}>{error.message}</Text>
        <CopyToClipboard text={error.message} />
      </Flex>

      <Flex sx={{ mt: 5, gap: 4 }}>
        <Button onClick={resetErrorBoundary}>Try again</Button>
        <ExternalLink
          sx={{ variant: "links.primary", color: "primary" }}
          href={SENSE_DISCORD_SUPPORT_CHANNEL}
        >
          Let us know
        </ExternalLink>
      </Flex>
    </Grid>
  );
}

interface ErrorBoundaryProps {
  fullHeight?: boolean;
}

export function ErrorBoundary({ children, fullHeight }: PropsWithChildren<ErrorBoundaryProps>): JSX.Element {
  const [updateCount, forceUpdate] = useReducer((c) => c + 1, 0);

  function handleError(error: Error, info: { componentStack: string }) {
    log.error(error.message, info);
  }

  return fullHeight ? (
    <div
      sx={{
        height: "100vh",
      }}
    >
      <ReactErrorBoundary
        FallbackComponent={ErrorFallback}
        onError={handleError}
        onReset={forceUpdate}
        resetKeys={[updateCount]}
      >
        {children}
      </ReactErrorBoundary>
    </div>
  ) : (
    <ReactErrorBoundary
      FallbackComponent={ErrorFallback}
      onError={handleError}
      onReset={forceUpdate}
      resetKeys={[updateCount]}
    >
      {children}
    </ReactErrorBoundary>
  );
}
