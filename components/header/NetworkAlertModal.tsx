/** @jsxImportSource theme-ui */
import { useState } from "react";
import { Flex, Text, NavLink } from "theme-ui";
import { DialogOverlay, DialogContent } from "@reach/dialog";
import { useBreakpointIndex } from "@theme-ui/match-media";

import Icon from "../Icon";
import { SupportedNetworks } from "../../lib/constants";
import { fadeIn, slideUp } from "../../lib/keyframes";
import { NetworkError } from "./AccountSelect";

const NetworkAlertModal = ({
  networkError,
  walletNetworkName,
}: {
  networkError: NetworkError;
  walletNetworkName: SupportedNetworks | null;
}): JSX.Element | null => {
  const [showDialog, setShowDialog] = useState(true);
  const bpi = useBreakpointIndex();

  if (networkError === "network mismatch") {
    return (
      <DialogOverlay isOpen={showDialog} onDismiss={() => setShowDialog(false)}>
        <DialogContent
          aria-label="Network Mismatch"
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
              wallet&apos;s network ({walletNetworkName}),{" "}
              <NavLink href={`/${walletNetworkName}`} p={0} sx={{}}>
                click here.
              </NavLink>
            </Text>
          </Flex>
        </DialogContent>
      </DialogOverlay>
    );
  }

  if (networkError === "unsupported network") {
    return (
      <DialogOverlay isOpen={showDialog} onDismiss={() => setShowDialog(false)}>
        <DialogContent
          aria-label="Unsupported Network"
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
              Your wallet is connected to an unsupported network, please switch it to{" "}
              {SupportedNetworks.ETH_MAINNET} or {SupportedNetworks.ETH_KOVAN} to continue.
            </Text>
          </Flex>
        </DialogContent>
      </DialogOverlay>
    );
  }

  return null;
};

export default NetworkAlertModal;
