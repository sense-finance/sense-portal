import { InjectedConnector } from "@web3-react/injected-connector";
// import { WalletConnectConnector } from "@web3-react/walletconnect-connector";
// import { WalletLinkConnector } from "@web3-react/walletlink-connector";
import { AbstractConnector } from "@web3-react/abstract-connector";
// import { networkToRpc } from "./network";
// import { SupportedNetworks } from "./constants";

// const POLLING_INTERVAL = 12000;

export type ConnectorName = "metaMask" | "walletConnect" | "walletLink";

export const injectedConnector = new InjectedConnector({
  supportedChainIds: [1, 5, 111, 999, 500022, 500032, 500050],
});

export const connectors: Array<[ConnectorName, AbstractConnector]> = [
  ["metaMask", injectedConnector],
  // [
  //   "walletConnect",
  //   new WalletConnectConnector({
  //     rpc: { 1: networkToRpc(SupportedNetworks.ETH_MAINNET, "alchemy") },
  //     bridge: "https://bridge.walletconnect.org",
  //     qrcode: true,
  //     pollingInterval: POLLING_INTERVAL,
  //   }),
  // ],
  // [
  //   "walletLink",
  //   new WalletLinkConnector({
  //     url: networkToRpc(SupportedNetworks.ETH_MAINNET, "alchemy"),
  //     appName: "sense",
  //   }),
  // ],
];
