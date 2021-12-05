/** @jsxImportSource theme-ui */
import * as React from "react";
import { Close, Flex, Heading } from "theme-ui";
import { DialogOverlay, DialogContent } from "@reach/dialog";
import { useBreakpointIndex } from "@theme-ui/match-media";

import { fadeIn, slideUp } from "@/lib/animation/keyframes";
import ExternalLink from "@/components/ExternalLink";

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
        aria-label="Pool Dialog"
        sx={{
          ...(bpi === 0
            ? { variant: "dialog.mobile", animation: `${slideUp} 350ms ease` }
            : { variant: "dialog.desktop", animation: `${fadeIn} 350ms ease`, width: "93.2rem" }),
          p: 0,
          py: 5,
          overflow: "hidden",
          borderRadius: "medium",
        }}
      >
        <div>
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
              sx={{ fontSize: 3, textAlign: "center", fontWeight: "body" }}
            >
              Lorem Ipsum
            </Heading>

            <ExternalLink href="" sx={{ color: "primary", mr: 0 }}>
              Pool
            </ExternalLink>
            <ExternalLink href="" sx={{ color: "primary", mr: 0 }}>
              Target Token
            </ExternalLink>
            <ExternalLink href="" sx={{ color: "primary", mr: 0 }}>
              Zero Token
            </ExternalLink>

            <Flex sx={{ justifyContent: "flex-end", flex: 1 }}>
              <Close aria-label="close" sx={{}} onClick={onDismiss} />
            </Flex>
          </Flex>
        </div>
      </DialogContent>
    </DialogOverlay>
  );
}
