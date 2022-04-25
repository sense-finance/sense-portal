/** @jsxImportSource theme-ui */
import { useEffect, useState } from "react";
import { useBreakpointIndex } from "@theme-ui/match-media";
import { Signer } from "ethers";
import { Stack } from "raam";
import { Heading, Box, Flex, Text, Spinner, Button, Close, ThemeUIStyleObject } from "theme-ui";
import { useWeb3React, UnsupportedChainIdError } from "@web3-react/core";
import { AbstractConnector } from "@web3-react/abstract-connector";
import { toast } from "react-hot-toast";
import { WalletConnectConnector } from "@web3-react/walletconnect-connector";

import { ConnectorName, connectors } from "@/lib/connectors";
import { useEagerConnect, useInactiveListener } from "@/lib/hooks";
import { formatAddress } from "@/lib/utils";
import { chainIdToNetworkName, formatNetworkName, getNetwork } from "@/lib/network";
import useTransactionStore from "@/stores/transactions";
import { fadeIn, slideUp } from "@/lib/animation/keyframes";
import AccountBox from "@/components/header/AccountBox";
import * as Dialog from "@/components/Dialog";
import Jazzicon from "@/components/Jazzicon";
import Icon from "@/components/Icon";
import NetworkAlertModal, { NetworkError } from "@/components/NetworkAlertModal";
import useAccountsStore from "@/stores/accounts";
import { TxStatus } from "@/types/transaction";
import { backendApi } from "@/lib/api";
import { SupportedNetworks } from "@/lib/constants";
import globalLog from "@/lib/logger";

const log = globalLog.getLogger("AccountSelect.tsx");

const TOS_MESSAGE = `Please sign this message to log in.
This won't cost you any ETH!

By signing, you accept Sense Finance's Terms of 
Service, which you can find here: 
https://sense.finance/tos

If you're connecting a hardware wallet, you'll need
to sign the message on your device too.
`;

function BackButton({ onClick }): JSX.Element {
  return (
    <Button onClick={onClick}>
      <Icon name="chevronLeft" color="background" size="1.0rem" sx={{ mr: 2 }} />
      Back
    </Button>
  );
}

function NetworkInfo({ openModal, address, pending, ...props }): JSX.Element {
  return (
    <Button
      aria-label="Connect wallet"
      variant="secondaryOutline"
      onClick={openModal}
      sx={{ borderRadius: "round" }}
      {...props}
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
            <Text data-testid="active-network-name" sx={{ fontFamily: "heading", color: "primary" }}>
              {formatNetworkName(getNetwork())}
            </Text>
            <Jazzicon address={address} sx={{ pl: 2 }} />
            <Text sx={{ pl: 2 }}>{formatAddress(address)}</Text>
          </Flex>
        )
      ) : (
        <Box mx={2}>Connect wallet</Box>
      )}
    </Button>
  );
}

export default function AccountSelect(props: { sx?: ThemeUIStyleObject }): JSX.Element {
  const bpi = useBreakpointIndex();
  const {
    library,
    account: address,
    activate,
    deactivate,
    connector,
    error,
    setError,
    chainId,
  } = useWeb3React();

  const triedEager = useEagerConnect();
  const [networkError, setNetworkError] = useState<NetworkError>(null);
  const { currentAccount: account, connectAccount, disconnectAccount } = useAccountsStore((state) => state);
  const [showDialog, setShowDialog] = useState(false);
  const [changeWallet, setChangeWallet] = useState(false);

  // When there's no account connected, react to logins (broadly speaking) on the injected provider, if it exists.
  useInactiveListener(!triedEager);

  useEffect(() => {
    // Show the network alert modal if either
    // 1) This wallet's web3 react connector doesn't support the network the wallet is on.
    if (error instanceof UnsupportedChainIdError) {
      setNetworkError("UNSUPPORTED_NETWORK");
      // 2) The network the wallet is on is different from the one the app is on.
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

  useEffect(() => {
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

  const handleClose = () => setShowDialog(false);
  const handleConnectWallet = async (name: ConnectorName, connector: AbstractConnector) => {
    if (account && account.name === name) {
      setChangeWallet(false);
    } else {
      try {
        await activate(connector, undefined, true);
        setChangeWallet(false);
      } catch (e) {
        log.error("Error when activating connector", e);
        setError(e);
      }
    }
  };

  return (
    <div>
      <NetworkAlertModal
        networkError={networkError}
        walletNetworkName={chainId ? chainIdToNetworkName(chainId) : null}
      />
      <NetworkInfo openModal={() => setShowDialog(true)} address={address} pending={pending} {...props} />
      <Dialog.Overlay isOpen={showDialog} onDismiss={handleClose} sx={{ zIndex: 2 }}>
        <Dialog.Content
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
            <Close
              aria-label="close"
              sx={{
                height: 4,
                width: 4,
                p: 0,
                position: "relative",
                top: "-0.4rem",
                left: "0.8rem",
                cursor: "pointer",
              }}
              onClick={handleClose}
            />
          </Flex>
          {changeWallet || !account ? (
            <Stack gap={3}>
              {connectors.map(([name, connector]) => (
                <Button
                  key={name}
                  onClick={() => handleConnectWallet(name, connector)}
                  variant="buttons.nostyle"
                  sx={{
                    display: "inline-flex",
                    width: "100%",
                    backgroundColor: "background",
                    p: 3,
                    border: "0.1rem solid",
                    borderColor: "border",
                    borderRadius: "medium",
                    flexDirection: "row",
                    alignItems: "center",
                    "&:hover": {
                      backgroundColor: "muted",
                      borderColor: "primary",
                    },
                  }}
                >
                  <Icon name={name} size={4} />
                  <Text sx={{ ml: 3 }}>{name[0].toUpperCase() + name.slice(1)}</Text>
                </Button>
              ))}
            </Stack>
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
                onClick={handleClose}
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
        </Dialog.Content>
      </Dialog.Overlay>
    </div>
  );
}
