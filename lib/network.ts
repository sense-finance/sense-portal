import { ethers } from "ethers";
import { providers as zeroExSeqProviders } from "@0xsequence/multicall";

import {
  SupportedNetworks,
  DEFAULT_NETWORK,
  MAINNET_VERSION,
  VERSIONING_CONTRACT,
  DEFAULT_TESTCHAIN_VERSION,
} from "./constants";
import globalLog from "@/lib/logger";

const log = globalLog.getLogger("network.ts");

export function isTestchain(network: SupportedNetworks): boolean {
  return ![SupportedNetworks.ETH_MAINNET, SupportedNetworks.ETH_KOVAN, SupportedNetworks.ETH_GOERLI].includes(
    network
  );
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
    case SupportedNetworks.ETH_KOVAN:
      if (nodeProvider === "alchemy") {
        return `https://eth-kovan.alchemyapi.io/v2/${process.env.NEXT_PUBLIC_ALCHEMY_KEY}`;
      }
      return `https://kovan.infura.io/v3/${process.env.NEXT_PUBLIC_INFURA_KEY}`;
    case SupportedNetworks.ETH_GOERLI:
      if (nodeProvider === "alchemy") {
        return `https://eth-goerli.alchemyapi.io/v2/${process.env.NEXT_PUBLIC_ALCHEMY_KEY}`;
      }
      return `https://goerli.infura.io/v3/${process.env.NEXT_PUBLIC_INFURA_KEY}`;
    case SupportedNetworks.ETH_OBSIDIAN:
      return `https://testchains.sense.finance/XAZl9_pZUF`;
    case SupportedNetworks.ETH_OPAL:
      return `https://testchains.sense.finance/3fRE6v43ly`;
    case SupportedNetworks.ETH_HELENITE:
      return `https://testchains.sense.finance/gHgGtsD2ye`;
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
    case SupportedNetworks.ETH_KOVAN:
      return `Kovan`;
    case SupportedNetworks.ETH_GOERLI:
      return `Görli`;
    case SupportedNetworks.ETH_OBSIDIAN:
      return `Obsidian`;
    case SupportedNetworks.ETH_OPAL:
      return `Opal`;
    case SupportedNetworks.ETH_HELENITE:
      return `Helenite`;
    case SupportedNetworks.ETH_LOCALHOST:
      return "Localhost";
    default:
      return `Mainnet`;
  }
}

export function chainIdToNetworkName(chainId: number): SupportedNetworks {
  switch (chainId) {
    case 1:
      return SupportedNetworks.ETH_MAINNET;
    case 5:
      return SupportedNetworks.ETH_GOERLI;
    case 42:
      return SupportedNetworks.ETH_KOVAN;
    case 111:
      return SupportedNetworks.ETH_OBSIDIAN;
    case 999:
      return SupportedNetworks.ETH_LOCALHOST;
    case 1337:
      return SupportedNetworks.ETH_LOCALHOST;
    // orc testchain v0.2.2
    case 500022:
      return SupportedNetworks.ETH_OPAL;
    case 500032:
      return SupportedNetworks.ETH_HELENITE;
    default:
      throw new Error(`Unsupported chain id ${chainId}`);
  }
}

// make a snap judgement about which network to use so that we can immediately start loading state
function determineNetwork(): SupportedNetworks {
  if (typeof (global as any).__TESTCHAIN__ !== "undefined" && (global as any).__TESTCHAIN__) {
    // if the testhchain global is set, connect to the testchain
    return SupportedNetworks.ETH_LOCALHOST;
  } else if (typeof window === "undefined") {
    // if not on the browser, connect to the default network
    // (eg when generating static pages at build-time)
    return DEFAULT_NETWORK;
  } else {
    // otherwise, to determine the network...
    // 1) check the URL
    if (window.location.pathname.includes("eth-mainnet")) {
      return SupportedNetworks.ETH_MAINNET;
    } else if (window.location.pathname.includes("eth-kovan")) {
      return SupportedNetworks.ETH_KOVAN;
    } else if (window.location.pathname.includes("eth-goerli")) {
      return SupportedNetworks.ETH_GOERLI;
    } else if (window.location.pathname.includes("eth-localhost")) {
      return SupportedNetworks.ETH_LOCALHOST;
    } else if (window.location.pathname.includes("eth-obsidian")) {
      return SupportedNetworks.ETH_OBSIDIAN;
    } else if (window.location.pathname.includes("eth-opal")) {
      return SupportedNetworks.ETH_OPAL;
    } else if (window.location.pathname.includes("eth-helenite")) {
      return SupportedNetworks.ETH_HELENITE;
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
  [SupportedNetworks.ETH_MAINNET]: null | zeroExSeqProviders.MulticallProvider;
  [SupportedNetworks.ETH_KOVAN]: null | zeroExSeqProviders.MulticallProvider;
  [SupportedNetworks.ETH_GOERLI]: null | zeroExSeqProviders.MulticallProvider;
  [SupportedNetworks.ETH_OBSIDIAN]: null | zeroExSeqProviders.MulticallProvider;
  [SupportedNetworks.ETH_OPAL]: null | zeroExSeqProviders.MulticallProvider;
  [SupportedNetworks.ETH_HELENITE]: null | zeroExSeqProviders.MulticallProvider;
  [SupportedNetworks.ETH_LOCALHOST]: null | zeroExSeqProviders.MulticallProvider;
};

const providerSingletons: ProviderSingletons = {
  [SupportedNetworks.ETH_MAINNET]: null,
  [SupportedNetworks.ETH_KOVAN]: null,
  [SupportedNetworks.ETH_GOERLI]: null,
  [SupportedNetworks.ETH_OBSIDIAN]: null,
  [SupportedNetworks.ETH_OPAL]: null,
  [SupportedNetworks.ETH_HELENITE]: null,
  [SupportedNetworks.ETH_LOCALHOST]: null,
};

const privateTestchains = [
  SupportedNetworks.ETH_LOCALHOST,
  SupportedNetworks.ETH_OBSIDIAN,
  SupportedNetworks.ETH_OPAL,
  SupportedNetworks.ETH_HELENITE,
];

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
      // Number of providers that need to agree on the state for it to be considered valid
      let quorum = 1;
      const network = currentNetwork.replace(/^eth-/, "");

      const providers = [
        new ethers.providers.InfuraProvider(network, process.env.NEXT_PUBLIC_INFURA_KEY),
        new ethers.providers.AlchemyProvider(network, process.env.NEXT_PUBLIC_ALCHEMY_KEY),
      ];

      if (currentNetwork === SupportedNetworks.ETH_MAINNET) {
        quorum = 2;
        providers.push(new ethers.providers.CloudflareProvider());
      }
      provider = new zeroExSeqProviders.MulticallProvider(
        new ethers.providers.FallbackProvider(providers, quorum),
        { timeWindow: 25 }
      );
    }

    providerSingletons[currentNetwork] = provider;
  }

  return provider;
}

export async function getVersion(network: SupportedNetworks): Promise<string> {
  if (isTestchain(network)) {
    return await getTestchainVersion(network);
  } else {
    return MAINNET_VERSION;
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
  testchainVersion = version ? `v${version}` : DEFAULT_TESTCHAIN_VERSION;
  return testchainVersion;
}
