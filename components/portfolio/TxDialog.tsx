/** @jsxImportSource theme-ui */
import * as React from "react";
import { Flex, Text } from "theme-ui";
import { DialogOverlay, DialogContent } from "@reach/dialog";
import { useBreakpointIndex } from "@theme-ui/match-media";

import Icon from "@/components/Icon";
import { fadeIn, slideUp } from "@/lib/keyframes";

type TxDialogProps = {
  isOpen: boolean;
  onDismiss: () => void;
};

function TxDialog({ isOpen, onDismiss }: TxDialogProps): JSX.Element | null {
  const bpi = useBreakpointIndex();
  const [tabIndex, setTabIndex] = React.useState(0);

  return (
    <DialogOverlay isOpen={isOpen} onDismiss={onDismiss}>
      <DialogContent
        aria-label={tabIndex === 0 ? "Deposit form" : "Withdraw form"}
        sx={
          bpi === 0
            ? { variant: "dialog.mobile", animation: `${slideUp} 350ms ease` }
            : { variant: "dialog.desktop", animation: `${fadeIn} 350ms ease`, width: "45.0rem" }
        }
      >
        <Flex sx={{ flexDirection: "column", alignItems: "center", mb: 3 }}>
          <Flex sx={{ alignItems: "center" }}>
            <Text variant="microHeading" sx={{ alignItems: "center" }}>
              Warning
            </Text>
            <Icon name="warning" sx={{ ml: 3, width: "2.3rem", height: "2.3rem" }} />
          </Flex>

          <Text sx={{ mt: 3 }}>
            Your wallet and this page are connected to different networks. To have the page match your
          </Text>
        </Flex>
      </DialogContent>
    </DialogOverlay>
  );
}

export default TxDialog;
