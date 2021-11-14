/** @jsxImportSource theme-ui */
import { useState } from "react";
import { Flex, Text, Heading } from "theme-ui";
import { DialogOverlay, DialogContent } from "@reach/dialog";
import { useBreakpointIndex } from "@theme-ui/match-media";
import { useRouter } from "next/router";
import { ethers } from "ethers";

import Icon from "./Icon";
import { getNetwork, networkToRpc, formatNetworkName } from "@/lib/network";
import { SupportedNetworks, DEFAULT_NETWORK } from "@/lib/constants";
import { fadeIn, slideUp } from "@/lib/keyframes";
import useAccountsStore from "@/stores/accounts";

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

  if (networkError === "NETWORK_MISMATCH") {
    return (
      <DialogOverlay isOpen={showDialog} onDismiss={() => setShowDialog(false)} sx={{ zIndex: 2 }} {...props}>
        <DialogContent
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

            {walletNetworkName ? (
              <Flex
                sx={{
                  cursor: "pointer",
                  p: 3,
                  mb: 3,
                  border: "0.1rem solid",
                  borderColor: "border",
                  borderRadius: "medium",
                  flexDirection: "row",
                  alignItems: "center",
                }}
                onClick={() => {
                  router.push({ pathname: router.pathname, query: { network: walletNetworkName } });
                  // all of our state could be wrong, easist thing is to just reload the page
                  router.events.on("routeChangeComplete", () => router.reload());
                }}
              >
                <Text>Switch page to {formatNetworkName(walletNetworkName)} </Text>{" "}
                <Icon name="chevronRight" size={"1.2rem"} sx={{ ml: 2 }} />
              </Flex>
            ) : null}

            {account?.name === "metaMask" && !isLocalhost ? (
              <Flex
                sx={{
                  cursor: "pointer",
                  p: 3,
                  border: "0.1rem solid",
                  borderColor: "border",
                  borderRadius: "medium",
                  flexDirection: "row",
                  alignItems: "center",
                }}
                onClick={async () => {
                  const rpcUrl = networkToRpc(getNetwork());
                  const provider = new ethers.providers.JsonRpcProvider(rpcUrl);
                  const { chainId } = await provider.getNetwork();
                  console.log(chainId, "chainId");
                  try {
                    // @ts-ignore
                    await window.ethereum.request({
                      method: "wallet_switchEthereumChain",
                      params: [{ chainId: "0x" + chainId.toString(16) }],
                    });
                  } catch (switchError) {
                    console.log(switchError, "switchError");
                    // This error code indicates that the chain has not been added to MetaMask
                    if (switchError.code === 4902) {
                      try {
                        // @ts-ignore
                        await window.ethereum.request({
                          method: "wallet_addEthereumChain",
                          params: [
                            {
                              chainId: "0x" + chainId.toString(16),
                              rpcUrls: [rpcUrl],
                              chainName: formatNetworkName(getNetwork()),
                            },
                          ],
                        });
                      } catch (addError) {
                        console.error(`Failed to add network to ${account.name}`);
                      }
                    }
                  }
                }}
              >
                <Text>Switch wallet to {formatNetworkName(getNetwork())}</Text>{" "}
                <Icon name="chevronRight" size={"1.2rem"} sx={{ ml: 2 }} />
              </Flex>
            ) : null}

            {isLocalhost ? (
              <Flex
                sx={{
                  p: 3,
                  flexDirection: "row",
                  alignItems: "center",
                }}
              >
                {" "}
                <Text>Switch wallet to {networkToRpc(getNetwork())}</Text>
              </Flex>
            ) : null}
          </Flex>
        </DialogContent>
      </DialogOverlay>
    );
  }

  if (networkError === "UNSUPPORTED_NETWORK") {
    return (
      <DialogOverlay isOpen={showDialog} onDismiss={() => setShowDialog(false)} sx={{ zIndex: 2 }} {...props}>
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
              {formatNetworkName(SupportedNetworks.ETH_MAINNET)} or{" "}
              {formatNetworkName(SupportedNetworks.ETH_KOVAN)} to continue.
            </Text>
          </Flex>
        </DialogContent>
      </DialogOverlay>
    );
  }

  if (networkError === "CANT_CONNECT") {
    return (
      <DialogOverlay isOpen={showDialog} onDismiss={() => setShowDialog(false)} sx={{ zIndex: 2 }} {...props}>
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

            <Text sx={{ mt: 3 }}>Unable to connect to the network set in the URL.</Text>
            <Flex
              sx={{
                cursor: "pointer",
                p: 3,
                mb: 3,
                border: "0.1rem solid",
                borderColor: "border",
                borderRadius: "medium",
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
            </Flex>
          </Flex>
        </DialogContent>
      </DialogOverlay>
    );
  }

  return null;
};

export default NetworkAlertModal;
