/** @jsxImportSource theme-ui */
import React, { useEffect, useState } from "react";
import { useBreakpointIndex } from "@theme-ui/match-media";
import { Stack } from "raam";
import { Heading, Box, Flex, Text, Spinner, Button, Close, ThemeUICSSObject } from "theme-ui";
import { DialogOverlay, DialogContent } from "@reach/dialog";
import { ethers } from "ethers";

import { WalletConnectConnector } from "@web3-react/walletconnect-connector";
import { useWeb3React, Web3ReactProvider, UnsupportedChainIdError } from "@web3-react/core";

import Icon from "../Icon";
import { connectors, ConnectorName } from "@/lib/connectors";
import useEagerConnect from "@/lib/hooks/useEagerConnect";
import useInactiveListener from "@/lib/hooks/useInactiveListener";
import { formatAddress } from "@/lib/utils";
import { chainIdToNetworkName, getNetwork } from "@/lib/network";
import useTransactionStore from "@/stores/transactions";
import { fadeIn, slideUp } from "@/lib/keyframes";
import AccountBox from "./AccountBox";
// import TransactionBox from "./TransactionBox";
import Jazzicon from "../Jazzicon";
import NetworkAlertModal from "./NetworkAlertModal";
import useAccountsStore from "@/stores/accounts";

export type NetworkError = null | "NETWORK_MISMATCH" | "UNSUPPORTED_NETWORK";

const walletButtonStyle: ThemeUICSSObject = {
  cursor: "pointer",
  p: 3,
  border: "0.1rem solid",
  borderColor: "border",
  borderRadius: "medium",
  flexDirection: "row",
  alignItems: "center",
};

const closeButtonStyle: ThemeUICSSObject = {
  height: 4,
  width: 4,
  p: 0,
  position: "relative",
  top: "-0.4rem",
  left: "0.8rem",
};

function WrappedAccountSelect(props): JSX.Element {
  return (
    <Web3ReactProvider getLibrary={(provider) => new ethers.providers.Web3Provider(provider)}>
      <AccountSelect {...props} />
    </Web3ReactProvider>
  );
}

function AccountSelect(props): JSX.Element {
  const { library, account: address, activate, connector, error, chainId } = useWeb3React();
  const account = useAccountsStore((state) => state.currentAccount);

  const triedEager = useEagerConnect();
  const [networkError, setNetworkError] = useState<NetworkError>(null);
  const [setAccount, disconnectAccount] = useAccountsStore((state) => [
    state.setAccount,
    state.disconnectAccount,
  ]);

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

  const [pending, txs] = useTransactionStore((state) => [
    state.transactions.findIndex((tx) => tx.status === "pending") > -1,
    state.transactions,
  ]);

  const [showDialog, setShowDialog] = React.useState(false);
  const [accountName, setAccountName] = React.useState<ConnectorName>();
  const [changeWallet, setChangeWallet] = React.useState(false);
  const [addresses, setAddresses] = React.useState<string[]>([]);

  const [showHwAddressSelector, setShowHwAddressSelector] = React.useState(false);

  const close = () => setShowDialog(false);
  const bpi = useBreakpointIndex();

  useEffect(() => {
    if (address && library) {
      const name = connectors.find(([, _connector]) => _connector === connector)?.[0];
      if (name) {
        setAccount({ address, name, type: "browser" }, library.getSigner());
      }
    }
  }, [address, connector]);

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
        activate(connector).then(() => {
          setAccountName(name);
          setChangeWallet(false);
        });
      }}
    >
      <Icon name={name} size={4} />
      <Text sx={{ ml: 3 }}>{name[0].toUpperCase() + name.slice(1)}</Text>
    </Flex>
  ));

  const BackButton = ({ onClick }) => (
    <Flex
      sx={{
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        mb: 3,
      }}
    >
      <Button onClick={onClick}>
        <Icon name="chevronLeft" color="background" size="1.0rem" sx={{ mr: 2 }} />
        Back
      </Button>
      <Close sx={closeButtonStyle} aria-label="close" onClick={close} />
    </Flex>
  );

  return (
    <Box>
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
          {changeWallet ? (
            <>
              <BackButton onClick={() => setChangeWallet(false)} />
              <Stack gap={3}>{walletOptions}</Stack>
              {accountName === "walletConnect" && (
                <Flex
                  onClick={() => {
                    (connector as WalletConnectConnector).walletConnectProvider.disconnect();
                    disconnectAccount();
                    setAccountName(undefined);
                    close();
                  }}
                  sx={walletButtonStyle}
                >
                  Disconnect
                </Flex>
              )}
            </>
          ) : (
            <>
              <Flex
                sx={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  mb: 3,
                }}
              >
                <Heading
                  sx={{
                    textAlign: ["center", "center", "left"],
                    fontSize: [4, 5],
                    fontWeight: "light",
                    color: "text",
                  }}
                >
                  {address ? "Account" : "Select a Wallet"}
                </Heading>
                <Close aria-label="close" sx={closeButtonStyle} onClick={close} />
              </Flex>
              {address ? (
                <>
                  <AccountBox
                    {...{ address, accountName }}
                    // This needs to be the change function for the wallet select dropdown
                    change={() => setChangeWallet(true)}
                    sx={{ mb: 3 }}
                  />
                  {/* <VotingWeight
                    sx={{ borderBottom: "0.1rem solid secondaryMuted", py: 1 }}
                  /> */}
                  {/* {txs?.length > 0 && <TransactionBox txs={txs} />} */}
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
              ) : (
                <Stack gap={3}>{walletOptions}</Stack>
              )}
            </>
          )}
        </DialogContent>
      </DialogOverlay>
    </Box>
  );
}

export default WrappedAccountSelect;

const ConnectWalletButton = ({ openModal, address, pending, ...props }) => (
  <Button
    aria-label="Connect wallet"
    variant="outline"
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
          <Jazzicon address={address} sx={{ mr: 2 }} />
          <Text>{formatAddress(address)}</Text>
        </Flex>
      )
    ) : (
      <Box mx={2}>Connect wallet</Box>
    )}
  </Button>
);
