import { ethers } from "ethers";
import { providers as zeroExSeqProviders } from "@0xsequence/multicall";

import {
  SupportedNetworks,
  DEFAULT_NETWORK,
  MAINNET_VERSION,
  VERSIONING_CONTRACT,
  GOERLI_VERSION,
  ChainIDs,
} from "./constants";
import globalLog from "@/lib/logger";

const log = globalLog.getLogger("network.ts");

export function isTestchain(network: SupportedNetworks): boolean {
  return ![SupportedNetworks.ETH_MAINNET, SupportedNetworks.ETH_GOERLI].includes(network);
}

export function networkToRpc(
  network: SupportedNetworks,
  nodeProvider: "infura" | "alchemy" = "alchemy"
): string {
  switch (network) {
    case SupportedNetworks.ETH_MAINNET:
      if (nodeProvider === "alchemy") {
        return `https://eth-mainnet.alchemyapi.io/v2/${process.env.NEXT_PUBLIC_ALCHEMY_KEY}`;
      }
      return `https://mainnet.infura.io/v3/${process.env.NEXT_PUBLIC_INFURA_KEY}`;
    case SupportedNetworks.ETH_GOERLI:
      if (nodeProvider === "alchemy") {
        return `https://eth-goerli.alchemyapi.io/v2/${process.env.NEXT_PUBLIC_ALCHEMY_KEY}`;
      }
      return `https://goerli.infura.io/v3/${process.env.NEXT_PUBLIC_INFURA_KEY}`;
    case SupportedNetworks.ETH_EMERALD:
      return `https://testchains.sense.finance/WrtqlsMIX9`;
    case SupportedNetworks.ETH_LOCALHOST:
      // TODO: try to parse it out of the url?
      return "http://localhost:8545/";
    default:
      if (nodeProvider === "alchemy") {
        return `https://eth-mainnet.alchemyapi.io/v2/${process.env.NEXT_PUBLIC_ALCHEMY_KEY}`;
      }
      return `https://mainnet.infura.io/v3/${process.env.NEXT_PUBLIC_INFURA_KEY}`;
  }
}

export function formatNetworkName(network: SupportedNetworks): string {
  switch (network) {
    case SupportedNetworks.ETH_MAINNET:
      return `Mainnet`;
    case SupportedNetworks.ETH_GOERLI:
      return `Görli`;
    case SupportedNetworks.ETH_EMERALD:
      return `Emerald`;
    case SupportedNetworks.ETH_LOCALHOST:
      return "Localhost";
    default:
      return `Mainnet`;
  }
}

export const idToNetworkMap: Record<ChainIDs, SupportedNetworks> = {
  1: SupportedNetworks.ETH_MAINNET,
  5: SupportedNetworks.ETH_GOERLI,
  31337: SupportedNetworks.ETH_LOCALHOST,
  500100: SupportedNetworks.ETH_EMERALD,
};

export const networkToIdMap: Record<SupportedNetworks, ChainIDs> = {
  [SupportedNetworks.ETH_MAINNET]: 1,
  [SupportedNetworks.ETH_GOERLI]: 5,
  [SupportedNetworks.ETH_LOCALHOST]: 31337,
  [SupportedNetworks.ETH_EMERALD]: 500100,
};

export function chainIdToNetworkName(chainId: ChainIDs): SupportedNetworks {
  const network = idToNetworkMap[chainId];
  if (network) return network;

  throw new Error(`Unsupported network with chainId ${chainId}`);
}

export function isNetworkSupported(network: SupportedNetworks): boolean {
  return Object.values(SupportedNetworks).includes(network);
}

// make a snap judgement about which network to use so that we can immediately start loading state
function determineNetwork(): SupportedNetworks {
  if (typeof (global as any).__TESTCHAIN__ !== "undefined" && (global as any).__TESTCHAIN__) {
    // if the testhchain global is set, connect to the testchain
    return SupportedNetworks.ETH_LOCALHOST;
  } else if (typeof window === "undefined") {
    // if not on the browser, use the global network preference if one exists, and use the default network if not
    // (eg when generating static pages at build-time)
    if ("network" in globalThis && isNetworkSupported(globalThis.network)) {
      return globalThis.network;
    } else {
      return DEFAULT_NETWORK;
    }
  } else {
    // otherwise, to determine the network...
    // 1) check the URL
    if (window.location.pathname.includes("eth-mainnet")) {
      return SupportedNetworks.ETH_MAINNET;
    } else if (window.location.pathname.includes("eth-goerli")) {
      return SupportedNetworks.ETH_GOERLI;
    } else if (window.location.pathname.includes("eth-localhost")) {
      return SupportedNetworks.ETH_LOCALHOST;
    } else if (window.location.pathname.includes("eth-emerald")) {
      return SupportedNetworks.ETH_EMERALD;
    }
    // 2) check the browser provider if there is one
    if (typeof (window as any).ethereum !== "undefined") {
      const chainId = parseInt((window as any).ethereum.chainId);
      try {
        const providerNetwork = chainIdToNetworkName(chainId);
        return providerNetwork;
      } catch (err) {
        log.error(`Browser provider connected to unsupported network with id ${chainId}`);
      }
    }
    // if it's not clear what network to connect to, use the default
    return DEFAULT_NETWORK;
  }
}

let networkSingleton: SupportedNetworks;
export function getNetwork(): SupportedNetworks {
  if (!networkSingleton) networkSingleton = determineNetwork();
  return networkSingleton;
}

type ProviderSingletons = {
  [network in SupportedNetworks]: zeroExSeqProviders.MulticallProvider | null;
};

const providerSingletons: ProviderSingletons = {
  [SupportedNetworks.ETH_MAINNET]: null,
  [SupportedNetworks.ETH_GOERLI]: null,
  [SupportedNetworks.ETH_EMERALD]: null,
  [SupportedNetworks.ETH_LOCALHOST]: null,
};

const privateTestchains = [SupportedNetworks.ETH_LOCALHOST, SupportedNetworks.ETH_EMERALD];

// Get a read-only ethereum provider
export function getProvider(network: SupportedNetworks): zeroExSeqProviders.MulticallProvider {
  // Chose the network we are referring to or default to the one set by the system.
  const currentNetwork = network ? network : getNetwork();

  let provider = providerSingletons[currentNetwork];
  if (provider === null) {
    log.debug(`Found network ${network} in \`getProvider\`.`);
    if (privateTestchains.includes(network)) {
      provider = new zeroExSeqProviders.MulticallProvider(
        new ethers.providers.JsonRpcProvider(networkToRpc(network))
      );
    } else {
      provider = new zeroExSeqProviders.MulticallProvider(
        new ethers.providers.AlchemyProvider(
          currentNetwork.replace(/^eth-/, ""),
          process.env.ALCHEMY_KEY || process.env.NEXT_PUBLIC_ALCHEMY_KEY
        ),
        {
          timeWindow: 25,
        }
      );
    }

    providerSingletons[currentNetwork] = provider;
  }

  return provider;
}

export async function getVersion(network: SupportedNetworks): Promise<string> {
  if (isTestchain(network)) {
    return await getTestchainVersion(network);
  } else if (network === SupportedNetworks.ETH_GOERLI) {
    return GOERLI_VERSION;
  } else if (network === SupportedNetworks.ETH_MAINNET) {
    return MAINNET_VERSION;
  } else {
    throw new Error("Couldn't get network version");
  }
}

let testchainVersion: string;
async function getTestchainVersion(network: SupportedNetworks): Promise<string> {
  if (testchainVersion) return testchainVersion;
  const versioningContract = new ethers.Contract(
    VERSIONING_CONTRACT,
    ["function version() view external returns (string memory)"],
    getProvider(network)
  );

  let version = undefined;
  try {
    version = await versioningContract.version();
  } catch (_) {
    log.error("Versioning contract not found.");
  }
  // If there's not a versioning contract, use the default testchain version
  testchainVersion = version ? `v${version}` : MAINNET_VERSION;
  return testchainVersion;
}
