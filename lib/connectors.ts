import { InjectedConnector } from "@web3-react/injected-connector";
import { WalletConnectConnector } from "@web3-react/walletconnect-connector";
// import { WalletLinkConnector } from "@web3-react/walletlink-connector";
import { LedgerConnector } from "@web3-react/ledger-connector";
import { TrezorConnector } from "@web3-react/trezor-connector";
import { AbstractConnector } from "@web3-react/abstract-connector";
import { networkToRpc, chainIdToNetworkName } from "@/lib/network";
import { SUPPORTED_CHAIN_IDS } from "@/lib/constants";

export type ConnectorName = "metaMask" | "walletConnect" | "walletLink" | "ledger" | "trezor";

export const injectedConnector = new InjectedConnector({
  supportedChainIds: SUPPORTED_CHAIN_IDS,
});

export const connectors: Array<[ConnectorName, AbstractConnector]> = [
  ["metaMask", injectedConnector],
  [
    "walletConnect",
    new WalletConnectConnector({
      rpc: SUPPORTED_CHAIN_IDS.reduce((acc, chainId) => {
        acc[chainId] = networkToRpc(chainIdToNetworkName(chainId), "alchemy");
        return acc;
      }, {}),
      bridge: "https://bridge.walletconnect.org",
      qrcode: true,
    }),
  ],
  [
    "ledger",
    new LedgerConnector({
      chainId: 1,
      url: networkToRpc(chainIdToNetworkName(1), "alchemy"),
    }),
  ],
  [
    "trezor",
    new TrezorConnector({
      chainId: 1,
      url: networkToRpc(chainIdToNetworkName(1), "alchemy"),
      manifestEmail: "dummy@abc.xyz",
      manifestAppUrl: "http://localhost:1234",
      config: { networkId: 1 },
    }),
  ],
  // [
  //   "walletLink",
  //   new WalletLinkConnector({
  //     url: networkToRpc(SupportedNetworks.ETH_MAINNET, "alchemy"),
  //     appName: "sense",
  //   }),
  // ],
];
