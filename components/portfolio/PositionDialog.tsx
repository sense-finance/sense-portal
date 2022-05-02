/** @jsxImportSource theme-ui */
import { ReactNode } from "react";
import { Flex, Text, Heading } from "theme-ui";
import { useBreakpointIndex } from "@theme-ui/match-media";
import { getTargetUnderlying, getTickerMetadata } from "@/lib/utils";

import { PT, YT } from "@/types/models";
import TokenIcon from "@/components/TokenIcon";
import * as Dialog from "@/components/Dialog";
import { fadeIn, slideUp } from "@/lib/animation/keyframes";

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
    <Dialog.Overlay isOpen={isOpen} onDismiss={onDismiss} sx={{ zIndex: 2 }}>
      <Dialog.Content
        aria-label="position dialog"
        sx={{
          ...(bpi === 0
            ? { variant: "dialog.mobile", animation: `${slideUp} 350ms ease` }
            : { variant: "dialog.desktop", animation: `${fadeIn} 350ms ease`, maxWidth: "59.6rem" }),
          p: 0,
          py: 5,
          overflow: "hidden",
          borderRadius: "medium",
        }}
      >
        <Flex sx={{ flexDirection: "column", alignItems: "center" }}>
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
    </Dialog.Overlay>
  );
}
