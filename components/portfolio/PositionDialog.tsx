/** @jsxImportSource theme-ui */
import { ReactNode } from "react";
import { Flex, Text, Heading, Close } from "theme-ui";
import { useBreakpointIndex } from "@theme-ui/match-media";
import { getTargetUnderlying, getTickerMetadata } from "@/lib/utils";

import { PT, YT } from "@/types/models";
import TokenIcon from "@/components/TokenIcon";
import * as Dialog from "@/components/Dialog";

interface PositionDialogProps extends GeneralPositionDialogProps {
  title: string;
  description?: string | ReactNode;
  position: PT | YT;
}

export interface GeneralPositionDialogProps {
  isOpen: boolean;
  onDismiss: () => void;
}

export function PositionDialog({
  isOpen,
  position,
  children,
  onDismiss,
  title,
  description,
}: React.PropsWithChildren<PositionDialogProps>): JSX.Element | null {
  const bpi = useBreakpointIndex();

  return (
    <Dialog.Root open={isOpen} onOpenChange={onDismiss} sx={{ zIndex: 2 }}>
      <Dialog.Content
        aria-label="position dialog"
        sx={{
          ...(bpi === 0 ? { variant: "dialog.mobile" } : { variant: "dialog.desktop", maxWidth: "59.6rem" }),
          p: 0,
          overflow: "hidden",
          borderRadius: "medium",
        }}
      >
        <Flex sx={{ py: 5, position: "relative", flexDirection: "column", alignItems: "center" }}>
          <Dialog.Close asChild>
            <Close
              aria-label="close"
              sx={{
                position: "absolute",
                top: 0,
                right: 0,
                m: 2,
                "&:hover": { cursor: "pointer", backgroundColor: "muted" },
              }}
            />
          </Dialog.Close>
          <Flex
            sx={{
              flexDirection: "column",
              alignItems: "center",
              px: 6,
            }}
          >
            <TokenIcon
              token={getTargetUnderlying(position.series.targetName) || position.series.underlyingName}
              protocol={getTickerMetadata(position.series.targetName)?.icon}
              assetType={position.kind}
            />

            <Heading
              as="h4"
              variant="microHeading"
              sx={{ fontSize: 3, mt: 3, textAlign: "center", fontWeight: "body" }}
            >
              {title}
            </Heading>

            {description && <Text sx={{ textAlign: "center", mt: 4, fontSize: 3 }}>{description}</Text>}

            {children}
          </Flex>
        </Flex>
      </Dialog.Content>
    </Dialog.Root>
  );
}
