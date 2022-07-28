import { InjectedConnector } from "@web3-react/injected-connector";
import { WalletConnectConnector } from "@web3-react/walletconnect-connector";
// import { WalletLinkConnector } from "@web3-react/walletlink-connector";
import { LedgerConnector, TrezorConnector } from "@oasisdex/connectors";
import { AbstractConnector } from "@web3-react/abstract-connector";
import { networkToRpc, chainIdToNetworkName, networkToIdMap } from "@/lib/network";
import { ChainIDs, SupportedNetworks, SUPPORTED_CHAIN_IDS } from "@/lib/constants";

export type ConnectorName = "metaMask" | "walletConnect" | "ledger" | "trezor" | "tally";

export const injectedMetaMaskConnector = new InjectedConnector({
  supportedChainIds: SUPPORTED_CHAIN_IDS,
});

export const injectedTallyConnector = new InjectedConnector({
  // currently tally supports only mainnet
  // see: https://github.com/ethereum/EIPs/blob/master/EIPS/eip-155.md
  supportedChainIds: [ChainIDs.ETH_MAINNET],
});

export interface ConnectorInfo {
  name: ConnectorName;
  icon: string;
  supportedChainIds: number[];
  connector: AbstractConnector;
}

export const connectorsMap: Record<ConnectorName, ConnectorInfo> = {
  metaMask: {
    name: "metaMask",
    icon: "metaMask",
    supportedChainIds: SUPPORTED_CHAIN_IDS,
    connector: injectedMetaMaskConnector,
  },
  tally: {
    name: "tally",
    icon: "tally",
    supportedChainIds: [ChainIDs.ETH_MAINNET],
    connector: injectedTallyConnector,
  },
  walletConnect: {
    name: "walletConnect",
    icon: "walletConnect",
    supportedChainIds: SUPPORTED_CHAIN_IDS,
    connector: new WalletConnectConnector({
      rpc: SUPPORTED_CHAIN_IDS.reduce((acc, chainId) => {
        acc[chainId] = networkToRpc(chainIdToNetworkName(chainId), "alchemy");
        return acc;
      }, {}),
      bridge: "https://bridge.walletconnect.org",
      qrcode: true,
    }),
  },
  ledger: {
    name: "ledger",
    icon: "ledger",
    supportedChainIds: [ChainIDs.ETH_MAINNET],
    connector: new LedgerConnector({
      chainId: ChainIDs.ETH_MAINNET,
      url: networkToRpc(chainIdToNetworkName(ChainIDs.ETH_MAINNET), "alchemy"),
    }),
  },
  trezor: {
    name: "trezor",
    icon: "trezor",
    supportedChainIds: [ChainIDs.ETH_MAINNET],
    connector: new TrezorConnector({
      chainId: ChainIDs.ETH_MAINNET,
      url: networkToRpc(chainIdToNetworkName(ChainIDs.ETH_MAINNET), "alchemy"),
      manifestEmail: "dummy@abc.xyz",
      manifestAppUrl: "http://localhost:1234",
      config: { networkId: ChainIDs.ETH_MAINNET },
    }),
  },
  // walletLink: {
  //     name: "walletLink",
  //     icon: "walletLink",
  //     supportedChainIds: [ChainIDs.ETH_MAINNET],
  // connector:   new WalletLinkConnector({
  //   url: networkToRpc(SupportedNetworks.ETH_MAINNET, "alchemy"),
  //   appName: "sense",
  // }),
  // }
};

export const connectorNames: Array<ConnectorName> = Object.keys(connectorsMap) as Array<ConnectorName>;
export const connectors: Array<ConnectorInfo> = connectorNames.map((name) => connectorsMap[name]);

export function getConnectorsByNetworkName(network: SupportedNetworks): Array<ConnectorInfo> {
  return connectors.filter(({ supportedChainIds }) => supportedChainIds.includes(networkToIdMap[network]));
}

export function getInjectedConnector(): InjectedConnector | null {
  const { ethereum } = window;

  if (ethereum?.isTally) {
    return injectedTallyConnector;
  }
  if (ethereum?.isMetaMask) {
    return injectedMetaMaskConnector;
  }

  return null;
}
