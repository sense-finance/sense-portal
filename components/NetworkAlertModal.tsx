/** @jsxImportSource theme-ui */
import { useState } from "react";
import { Flex, Text, Heading, Button } from "theme-ui";
import { useBreakpointIndex } from "@theme-ui/match-media";
import { useRouter } from "next/router";

import Icon from "./Icon";
import { getNetwork, networkToRpc, formatNetworkName, isNetworkSupported } from "@/lib/network";
import { SupportedNetworks, DEFAULT_NETWORK } from "@/lib/constants";
import { fadeIn, slideUp } from "@/lib/animation/keyframes";
import * as Dialog from "./Dialog";
import useAccountsStore from "@/stores/accounts";
import { switchWalletNetwork } from "@/lib/api/wallet";

export type NetworkError = null | "NETWORK_MISMATCH" | "UNSUPPORTED_NETWORK" | "CANT_CONNECT";

const NetworkAlertModal = ({
  networkError,
  walletNetworkName,
  ...props
}: {
  networkError: NetworkError;
  walletNetworkName: SupportedNetworks | null;
}): JSX.Element | null => {
  const [showDialog, setShowDialog] = useState(true);
  const bpi = useBreakpointIndex();
  const account = useAccountsStore((state) => state.currentAccount);
  const router = useRouter();
  const isLocalhost = getNetwork() === SupportedNetworks.ETH_LOCALHOST;
  const walletNetworkSupported = walletNetworkName && isNetworkSupported(walletNetworkName);

  if (networkError === "NETWORK_MISMATCH") {
    return (
      <Dialog.Overlay isOpen={showDialog} sx={{ zIndex: 2 }} {...props}>
        <Dialog.Content
          aria-label="Network Mismatch"
          sx={
            bpi === 0
              ? { variant: "dialog.mobile", animation: `${slideUp} 350ms ease` }
              : { variant: "dialog.desktop", animation: `${fadeIn} 350ms ease`, width: "45.0rem" }
          }
        >
          <Flex sx={{ flexDirection: "column", mb: 3, p: 3 }}>
            <Flex sx={{ justifyContent: "center" }}>
              <Heading sx={{ fontSize: [3, 4], fontWeight: "light" }}>Notice</Heading>
            </Flex>

            <Text sx={{ my: 3 }}>
              Your wallet and this page are connected to different networks. You can either switch the page or
              switch your wallet.
            </Text>

            {walletNetworkName && walletNetworkSupported ? (
              <Button
                variant="secondaryOutline"
                sx={{
                  p: 3,
                  mb: 3,
                  textAlign: "left",
                }}
                onClick={() => {
                  router.push({
                    pathname: router.pathname,
                    query: { ...router.query, network: walletNetworkName },
                  });
                  // all of our state could be wrong, easist thing is to just reload the page
                  router.events.on("routeChangeComplete", () => router.reload());
                }}
              >
                <Text>Switch page to {formatNetworkName(walletNetworkName)} </Text>{" "}
                <Icon name="chevronRight" size={"1.2rem"} sx={{ ml: 2 }} />
              </Button>
            ) : null}

            {account?.name === "metaMask" && !isLocalhost ? (
              <Button
                variant="secondaryOutline"
                sx={{
                  p: 3,
                  textAlign: "left",
                }}
                onClick={() => switchWalletNetwork(getNetwork())}
              >
                <Text>Switch wallet to {formatNetworkName(getNetwork())}</Text>{" "}
                <Icon name="chevronRight" size={"1.2rem"} sx={{ ml: 2 }} />
              </Button>
            ) : null}

            {isLocalhost ? (
              <Button
                variant="secondaryOutline"
                sx={{
                  p: 3,
                  textAlign: "left",
                }}
              >
                <Text>Switch wallet to {networkToRpc(getNetwork())}</Text>
              </Button>
            ) : null}
          </Flex>
        </Dialog.Content>
      </Dialog.Overlay>
    );
  }

  if (networkError === "UNSUPPORTED_NETWORK") {
    return (
      <Dialog.Overlay
        isOpen={showDialog}
        onDismiss={() => setShowDialog(false)}
        sx={{ zIndex: 2 }}
        {...props}
      >
        <Dialog.Content
          aria-label="Unsupported Network"
          sx={
            bpi === 0
              ? { variant: "dialog.mobile", animation: `${slideUp} 350ms ease` }
              : { variant: "dialog.desktop", animation: `${fadeIn} 350ms ease`, width: "45.0rem" }
          }
        >
          <Flex sx={{ flexDirection: "column", mb: 3, p: 3 }}>
            <Flex sx={{ justifyContent: "center", alignItems: "center" }}>
              <Heading sx={{ fontSize: [3, 4], fontWeight: "light" }}>Warning</Heading>
              <Icon name="warning" sx={{ ml: 3, width: "2.3rem", height: "2.3rem" }} />
            </Flex>

            <Text sx={{ my: 3 }}>
              Your wallet is connected to an unsupported network. Please switch it to{" "}
              {formatNetworkName(DEFAULT_NETWORK)} to continue.
            </Text>

            {!isLocalhost ? (
              <Button
                variant="secondaryOutline"
                sx={{
                  p: 3,
                  textAlign: "left",
                }}
                onClick={() => switchWalletNetwork(DEFAULT_NETWORK)}
              >
                <Text>Switch wallet to {formatNetworkName(DEFAULT_NETWORK)}</Text>{" "}
                <Icon name="chevronRight" size={"1.2rem"} sx={{ ml: 2 }} />
              </Button>
            ) : null}
          </Flex>
        </Dialog.Content>
      </Dialog.Overlay>
    );
  }

  if (networkError === "CANT_CONNECT") {
    return (
      <Dialog.Overlay
        isOpen={showDialog}
        onDismiss={() => setShowDialog(false)}
        sx={{ zIndex: 2 }}
        {...props}
      >
        <Dialog.Content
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

            <Text sx={{ mt: 3 }}>Unable to connect to the network set in the URL.</Text>
            <Button
              variant="secondaryOutline"
              sx={{
                flexDirection: "row",
                alignItems: "center",
              }}
              onClick={() => {
                router.push({ pathname: router.pathname, query: { network: DEFAULT_NETWORK } });
                // all of our state could be wrong, easist thing is to just reload the page
                router.events.on("routeChangeComplete", () => router.reload());
              }}
            >
              <Text>Switch page to {formatNetworkName(DEFAULT_NETWORK)} </Text>{" "}
              <Icon name="chevronRight" size={"1.2rem"} sx={{ ml: 2 }} />
            </Button>
          </Flex>
        </Dialog.Content>
      </Dialog.Overlay>
    );
  }

  return null;
};

export default NetworkAlertModal;
