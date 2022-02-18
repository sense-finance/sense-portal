/** @jsxImportSource theme-ui */
import React, { useEffect, useState } from "react";
import { useBreakpointIndex } from "@theme-ui/match-media";
import { Signer } from "ethers";
import { Stack } from "raam";
import { Heading, Box, Flex, Text, Spinner, Button, Close, ThemeUICSSObject } from "theme-ui";
import { DialogOverlay, DialogContent } from "@reach/dialog";
import { useWeb3React, UnsupportedChainIdError } from "@web3-react/core";
import { toast } from "react-hot-toast";

import { connectors } from "@/lib/connectors";
import { useEagerConnect, useInactiveListener } from "@/lib/hooks";
import { formatAddress } from "@/lib/utils";
import { chainIdToNetworkName, formatNetworkName, getNetwork, getProvider } from "@/lib/network";
import useTransactionStore from "@/stores/transactions";
import { fadeIn, slideUp } from "@/lib/animation/keyframes";
import AccountBox from "@/components/header/AccountBox";
import Jazzicon from "@/components/Jazzicon";
import Icon from "@/components/Icon";
import NetworkAlertModal, { NetworkError } from "@/components/NetworkAlertModal";
import useAccountsStore from "@/stores/accounts";
import { TxStatus } from "@/types/transaction";
import { backendApi } from "@/lib/api";
import { SupportedNetworks } from "@/lib/constants";

const TOS_MESSAGE = `Please sign this message to log in.
This won't cost you any ETH!

By signing, you accept Sense Finance's Terms of Service, which you can find here: https://sense.finance/tos

If you're connecting a hardware wallet, you'll need to sign the message on your device too.
`;

// const walletButtonStyle: ThemeUICSSObject = {
//   cursor: "pointer",
//   p: 3,
//   border: "0.1rem solid",
//   borderColor: "border",
//   borderRadius: "medium",
//   flexDirection: "row",
//   alignItems: "center",
// };

const closeButtonStyle: ThemeUICSSObject = {
  height: 4,
  width: 4,
  p: 0,
  position: "relative",
  top: "-0.4rem",
  left: "0.8rem",
};

const BackButton = ({ onClick }) => (
  <Button onClick={onClick}>
    <Icon name="chevronLeft" color="background" size="1.0rem" sx={{ mr: 2 }} />
    Back
  </Button>
);

export default function AccountSelect(props): JSX.Element {
  const { library, account: address, activate, deactivate, connector, error, chainId } = useWeb3React();

  const triedEager = useEagerConnect();
  const [networkError, setNetworkError] = useState<NetworkError>(null);
  const { currentAccount: account, connectAccount, disconnectAccount } = useAccountsStore((state) => state);
  const [showDialog, setShowDialog] = React.useState(false);
  const [changeWallet, setChangeWallet] = React.useState(false);

  // when there's no account connected, react to logins (broadly speaking) on the injected provider, if it exists
  useInactiveListener(!triedEager);

  useEffect(() => {
    // show the network alert modal if either
    // 1) this wallet's web3 react connector doesn't support the network the wallet is on
    if (error instanceof UnsupportedChainIdError) {
      setNetworkError("UNSUPPORTED_NETWORK");
      // 2) the network the wallet is on is different from the one the app is on
    } else if (chainId !== undefined && chainIdToNetworkName(chainId) !== getNetwork()) {
      setNetworkError("NETWORK_MISMATCH");
    } else {
      setNetworkError(null);
    }
  }, [chainId, error]);

  const [pending] = useTransactionStore((state) => [
    state.transactions.findIndex((tx) => tx.status === TxStatus.Pending) > -1,
    state.transactions,
  ]);

  const close = () => setShowDialog(false);
  const bpi = useBreakpointIndex();

  async function signToS(address: string, signer: Signer): Promise<boolean> {
    if (getNetwork() !== SupportedNetworks.ETH_MAINNET) return true;
    let hasSigned = false;
    try {
      hasSigned = await backendApi.hasSignedToS(address);
    } catch (e) {
      toast.error("Failed to connect to Sense Portal.");
      return false;
    }
    if (!hasSigned) {
      try {
        const sig = await signer.signMessage(TOS_MESSAGE);
        await backendApi.submitToSSignature(address, sig);
        return true;
      } catch (e) {
        toast.error(`Please sign the Terms of Service to continue using the Sense Portal.`);
        return false;
      }
    } else {
      return true;
    }
  }

  useEffect(() => {
    if (address && library) {
      const name = connectors.find(([, _connector]) => _connector === connector)?.[0];
      if (name) {
        const signer = library.getSigner();
        signToS(address, signer).then((hasSigned) => {
          if (hasSigned) {
            connectAccount({ address, name, type: "browser" }, signer);
          } else {
            deactivate();
          }
        });
      }
    } else {
      disconnectAccount();
    }
  }, [address, library, connector]);

  const walletOptions = connectors.map(([name, connector]) => (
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
      key={name}
      onClick={() => {
        if (account && account.name === name) {
          setChangeWallet(false);
        } else {
          activate(connector).then(() => {
            setChangeWallet(false);
          });
        }
      }}
    >
      <Icon name={name} size={4} />
      <Text sx={{ ml: 3 }}>{name[0].toUpperCase() + name.slice(1)}</Text>
    </Flex>
  ));

  return (
    <div>
      <NetworkAlertModal
        networkError={networkError}
        walletNetworkName={chainId ? chainIdToNetworkName(chainId) : null}
      />
      <ConnectWalletButton
        openModal={() => setShowDialog(true)}
        address={address}
        pending={pending}
        {...props}
      />
      <DialogOverlay isOpen={showDialog} onDismiss={close} sx={{ zIndex: 2 }}>
        <DialogContent
          aria-label="Change Wallet"
          sx={
            bpi === 0
              ? { variant: "dialog.mobile", animation: `${slideUp} 350ms ease` }
              : {
                  variant: "dialog.desktop",
                  animation: `${fadeIn} 350ms ease`,
                  width: "45.0rem",
                }
          }
        >
          <Flex
            sx={{
              flexDirection: "row",
              justifyContent: "space-between",
              mb: 3,
            }}
          >
            {changeWallet && account ? (
              <BackButton onClick={() => setChangeWallet(false)} />
            ) : (
              <Heading
                sx={{
                  textAlign: ["center", "center", "left"],
                  fontSize: [4, 5],
                  fontWeight: "light",
                  color: "text",
                }}
              >
                {account ? "Account" : "Select a Wallet"}
              </Heading>
            )}
            <Close aria-label="close" sx={closeButtonStyle} onClick={close} />
          </Flex>
          {changeWallet || !account ? (
            <>
              <Stack gap={3}>{walletOptions}</Stack>
              {/*accountName === "walletConnect" && (
                <Flex
                  onClick={() => {
                    (connector as WalletConnectConnector).walletConnectProvider.disconnect();
                    disconnectAccount();
                    close();
                  }}
                  sx={walletButtonStyle}
                >
                  Disconnect
                </Flex>
              )*/}
            </>
          ) : (
            <>
              <AccountBox
                address={account.address}
                accountName={account.name}
                // This needs to be the change function for the wallet select dropdown
                change={() => setChangeWallet(true)}
                sx={{ mb: 3 }}
              />
              <Button
                onClick={close}
                sx={{
                  display: ["block", "none"],
                  width: "100%",
                  mt: 4,
                  mb: 2,
                  py: 3,
                }}
              >
                Close
              </Button>
            </>
          )}
        </DialogContent>
      </DialogOverlay>
    </div>
  );
}

const ConnectWalletButton = ({ openModal, address, pending, ...props }) => (
  <Button
    aria-label="Connect wallet"
    variant="secondaryOutline"
    sx={{ borderRadius: "round" }}
    {...props}
    onClick={openModal}
  >
    {address ? (
      pending ? (
        <Flex sx={{ display: "inline-flex" }}>
          <Spinner
            size={16}
            sx={{
              alignSelf: "center",
              mr: 2,
            }}
          />
          <Text sx={{ color: "mutedOrange" }}>TX Pending</Text>
        </Flex>
      ) : (
        <Flex sx={{ alignItems: "center", mr: 2 }}>
          <Text sx={{ fontFamily: "heading", color: "primary" }}>{formatNetworkName(getNetwork())}</Text>
          <Jazzicon address={address} sx={{ pl: 2 }} />
          <Text sx={{ pl: 2 }}>{formatAddress(address)}</Text>
        </Flex>
      )
    ) : (
      <Box mx={2}>Connect wallet</Box>
    )}
  </Button>
);
