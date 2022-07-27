import { InjectedConnector } from "@web3-react/injected-connector";
import { WalletConnectConnector } from "@web3-react/walletconnect-connector";
// import { WalletLinkConnector } from "@web3-react/walletlink-connector";
import { LedgerConnector, TrezorConnector } from "@oasisdex/connectors";
import { AbstractConnector } from "@web3-react/abstract-connector";
import { networkToRpc, chainIdToNetworkName } from "@/lib/network";
import { SupportedNetworks, SUPPORTED_CHAIN_IDS } from "@/lib/constants";

export type ConnectorName = "metaMask" | "walletConnect" | "ledger" | "trezor" | "tally";

export const injectedMetaMaskConnector = new InjectedConnector({
  supportedChainIds: SUPPORTED_CHAIN_IDS,
});

export const injectedTallyConnector = new InjectedConnector({
  // currently tally supports only mainnet
  // see: https://github.com/ethereum/EIPs/blob/master/EIPS/eip-155.md
  supportedChainIds: [1],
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
    supportedChainIds: [1],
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
    supportedChainIds: [1],

    connector: new LedgerConnector({
      chainId: 1,
      url: networkToRpc(chainIdToNetworkName(1), "alchemy"),
    }),
  },
  trezor: {
    name: "trezor",
    icon: "trezor",
    supportedChainIds: [1],
    connector: new TrezorConnector({
      chainId: 1,
      url: networkToRpc(chainIdToNetworkName(1), "alchemy"),
      manifestEmail: "dummy@abc.xyz",
      manifestAppUrl: "http://localhost:1234",
      config: { networkId: 1 },
    }),
  },
  // walletLink: {
  //     name: "walletLink",
  //     icon: "walletLink",
  //     supportedChainIds: [1],
  // connector:   new WalletLinkConnector({
  //   url: networkToRpc(SupportedNetworks.ETH_MAINNET, "alchemy"),
  //   appName: "sense",
  // }),
  // }
};

export const connectorNames: Array<ConnectorName> = Object.keys(connectorsMap) as Array<ConnectorName>;
export const connectors: Array<ConnectorInfo> = connectorNames.map((name) => connectorsMap[name]);

export function getConnectorsByChainId(chainId: number): Array<ConnectorInfo> {
  return connectors.filter(({ supportedChainIds }) => supportedChainIds.includes(chainId));
}

export function getConnectorsByNetworkName(network: SupportedNetworks): Array<ConnectorInfo> {
  return connectors.filter(({ supportedChainIds }) =>
    supportedChainIds.map(chainIdToNetworkName).includes(network)
  );
}

export function getActiveInjectedConnector(
  ethereum: NonNullable<typeof window.ethereum>
): InjectedConnector | null {
  if (ethereum.isTally) {
    return injectedTallyConnector;
  }
  if (ethereum.isMetaMask) {
    return injectedMetaMaskConnector;
  }

  return null;
}
