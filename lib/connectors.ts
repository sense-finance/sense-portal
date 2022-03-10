import { InjectedConnector } from "@web3-react/injected-connector";
import { WalletConnectConnector } from "@web3-react/walletconnect-connector";
// import { WalletLinkConnector } from "@web3-react/walletlink-connector";
import { AbstractConnector } from "@web3-react/abstract-connector";
import { networkToRpc, chainIdToNetworkName } from "./network";

const POLLING_INTERVAL = 12000;
const SUPPORTED_CHAIN_IDS = [1, 5, 111, 999, 500022, 500032];

export type ConnectorName = "metaMask" | "walletConnect" | "walletLink";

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
      pollingInterval: POLLING_INTERVAL,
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
