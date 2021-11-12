/** @jsxImportSource theme-ui */
import * as React from "react";
import { Flex, Text, Link, Heading } from "theme-ui";
import { DialogOverlay, DialogContent } from "@reach/dialog";
import { useBreakpointIndex } from "@theme-ui/match-media";

import { fadeIn, slideUp } from "@/lib/keyframes";
import { getEtherscanLink } from "@/lib/utils";
import { getNetwork } from "@/lib/network";
import Icon from "../Icon";
import { Position } from "@/types/token";

type PositionDialogProps = {
  title: string;
  description: string;
  isOpen: boolean;
  onDismiss: () => void;
  position: Position;
  tokenIcon: React.ReactNode;
};

function PositionDialog({
  isOpen,
  children,
  onDismiss,
  title,
  description,
  tokenIcon,
}: React.PropsWithChildren<PositionDialogProps>): JSX.Element | null {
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
          pb: 5,
          overflow: "hidden",
          borderRadius: "medium",
        }}
      >
        <Flex sx={{ flexDirection: "column", alignItems: "center" }}>
          <Flex
            sx={{
              flex: 1,
              fontSize: 3,
              py: 5,
              backgroundColor: "transparent",
              color: "primary",
            }}
          >
            {title}
          </Flex>

          <Flex
            sx={{
              flexDirection: "column",
              alignItems: "center",
              px: 6,
            }}
          >
            {tokenIcon}
            <Heading as="h4" variant="microHeading" sx={{ fontSize: 4, mt: 3 }}>
              cDAI
            </Heading>

            <Text sx={{ textAlign: "center", mt: 1, fontSize: 3 }}>{description}</Text>

            {children}

            <Text sx={{ display: "inline-flex", alignItems: "center", fontWeight: 3, mt: 5 }}>
              Contract:
              <Link
                href={getEtherscanLink(getNetwork(), "0xAB10A063F", "address")}
                target="_blank"
                sx={{
                  whiteSpace: "nowrap",
                  display: "flex",
                  flexDirection: "row",
                  justifyContent: "center",
                  alignItems: "center",
                  color: "primary",
                  pl: 2,
                  flex: 1,
                  textDecoration: "none",
                  "&:hover": {
                    color: "darkerPrimary",
                    backgroundColor: "backgrwhiteound",
                  },
                }}
              >
                0xAB10A063F
                <Icon name="arrowTopRight" size="1.4rem" sx={{ ml: 1 }} />
              </Link>
            </Text>
          </Flex>
        </Flex>
      </DialogContent>
    </DialogOverlay>
  );
}

export default PositionDialog;
