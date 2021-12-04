/** @jsxImportSource theme-ui */
import * as React from "react";
import { Flex, Heading } from "theme-ui";
import { DialogOverlay, DialogContent } from "@reach/dialog";
import { useBreakpointIndex } from "@theme-ui/match-media";

import { fadeIn, slideUp } from "@/lib/animation/keyframes";

interface PoolDialogProps {
  isOpen: boolean;
  onDismiss: () => void;
  tokenIcon: React.ReactNode;
}

export function PoolDialog({
  isOpen,
  onDismiss,
  tokenIcon,
}: React.PropsWithChildren<PoolDialogProps>): JSX.Element | null {
  const bpi = useBreakpointIndex();

  return (
    <DialogOverlay isOpen={isOpen} onDismiss={onDismiss} sx={{ zIndex: 2 }}>
      <DialogContent
        aria-label="Management Dialog"
        sx={{
          ...(bpi === 0
            ? { variant: "dialog.mobile", animation: `${slideUp} 350ms ease` }
            : { variant: "dialog.desktop", animation: `${fadeIn} 350ms ease`, width: "59.6rem" }),
          p: 0,
          py: 5,
          overflow: "hidden",
          borderRadius: "medium",
        }}
      >
        <Flex sx={{ flexDirection: "column", alignItems: "center" }}>
          <Flex
            sx={{
              alignItems: "center",
              px: 6,
            }}
          >
            {tokenIcon}

            <Heading
              as="h4"
              variant="microHeading"
              sx={{ fontSize: 3, mt: 3, textAlign: "center", fontWeight: "body" }}
            >
              Lorem Ipsum
            </Heading>
          </Flex>
        </Flex>
      </DialogContent>
    </DialogOverlay>
  );
}
