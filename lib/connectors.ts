import { InjectedConnector } from "@web3-react/injected-connector";
import { WalletConnectConnector } from "@web3-react/walletconnect-connector";
// import { WalletLinkConnector } from "@web3-react/walletlink-connector";
import { AbstractConnector } from "@web3-react/abstract-connector";
import { networkToRpc, chainIdToNetworkName } from "@/lib/network";
import { SUPPORTED_CHAIN_IDS } from "@/lib/constants";

export type ConnectorName = "metaMask" | "walletConnect" | "walletLink" | "tally";

export const injectedMetaMaskConnector = new InjectedConnector({
  supportedChainIds: SUPPORTED_CHAIN_IDS,
});

export const injectedTallyConnector = new InjectedConnector({
  // currently tally supports only mainnet
  // see: https://github.com/ethereum/EIPs/blob/master/EIPS/eip-155.md
  supportedChainIds: [1],
});

export const connectors: Array<[ConnectorName, AbstractConnector]> = [
  ["metaMask", injectedMetaMaskConnector],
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
  ["tally", injectedTallyConnector],
  // [
  //   "walletLink",
  //   new WalletLinkConnector({
  //     url: networkToRpc(SupportedNetworks.ETH_MAINNET, "alchemy"),
  //     appName: "sense",
  //   }),
  // ],
];
