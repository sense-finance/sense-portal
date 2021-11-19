import { ethers } from "ethers";

import useAccountsStore from "@/stores/accounts";
import {
  SupportedNetworks,
  DEFAULT_NETWORK,
  VERSIONING_CONTRACT,
  DEFAULT_TESTCHAIN_VERSION,
} from "./constants";
import { resolveAddressAndAbi, findAbi } from "./chaindata/contracts";
import invariant from "tiny-invariant";
import globalLog from "@/lib/logger";

const log = globalLog.getLogger("network.ts");

export function isTestchain(network: SupportedNetworks): boolean {
  return ![SupportedNetworks.ETH_MAINNET, SupportedNetworks.ETH_KOVAN].includes(network);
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
    case SupportedNetworks.ETH_OBSIDIAN:
      return `https://testchains.sense.finance/XAZl9_pZUF`;
    case SupportedNetworks.ETH_OPAL:
      return `https://testchains.sense.finance/3fRE6v43ly`;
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
    case SupportedNetworks.ETH_OBSIDIAN:
      return `Obsidian`;
    case SupportedNetworks.ETH_OPAL:
      return `Opal`;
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
    } else if (window.location.pathname.includes("eth-localhost")) {
      return SupportedNetworks.ETH_LOCALHOST;
    } else if (window.location.pathname.includes("eth-obsidian")) {
      return SupportedNetworks.ETH_OBSIDIAN;
    } else if (window.location.pathname.includes("eth-opal")) {
      return SupportedNetworks.ETH_OPAL;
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
  [SupportedNetworks.ETH_MAINNET]: null | ethers.providers.AlchemyProvider | ethers.providers.JsonRpcProvider;
  [SupportedNetworks.ETH_KOVAN]: null | ethers.providers.AlchemyProvider | ethers.providers.JsonRpcProvider;
  [SupportedNetworks.ETH_OBSIDIAN]: null | ethers.providers.JsonRpcProvider;
  [SupportedNetworks.ETH_OPAL]: null | ethers.providers.JsonRpcProvider;
  [SupportedNetworks.ETH_LOCALHOST]: null | ethers.providers.JsonRpcProvider;
};

const providerSingletons: ProviderSingletons = {
  [SupportedNetworks.ETH_MAINNET]: null,
  [SupportedNetworks.ETH_KOVAN]: null,
  [SupportedNetworks.ETH_OBSIDIAN]: null,
  [SupportedNetworks.ETH_OPAL]: null,
  [SupportedNetworks.ETH_LOCALHOST]: null,
};

export function getProvider(
  network: SupportedNetworks
): ethers.providers.AlchemyProvider | ethers.providers.JsonRpcProvider {
  // Chose the network we are referring to or default to the one set by the system.
  const currentNetwork = network ? network : getNetwork();

  let provider = providerSingletons[currentNetwork];
  if (provider === null) {
    log.debug(`Found network ${network} in \`getProvider\`.`);
    if (
      [SupportedNetworks.ETH_LOCALHOST, SupportedNetworks.ETH_OBSIDIAN, SupportedNetworks.ETH_OPAL].includes(
        network
      )
    ) {
      provider = new ethers.providers.JsonRpcProvider(networkToRpc(network));
    } else {
      provider = new ethers.providers.AlchemyProvider(
        currentNetwork.replace(/^eth-/, ""),
        process.env.NEXT_PUBLIC_ALCHEMY_KEY
      );
    }

    providerSingletons[currentNetwork] = provider;
  }

  return provider;
}

/**
 * Returns an ethers contract instance.
 * @param address - The address of the contract. An address and abi must exist in `chaindata/` for the current network.
 * @param tryConnected - Should we try to connect a wallet signer to the contract
 * (a wallet must be connected, otherwise this will throw). Defaults to false.
 */
export async function getContractByAddressAndAbi(
  address: string,
  abiName: string,
  tryConnected = false
): Promise<ethers.Contract> {
  const abi = await findAbi(abiName);

  if (tryConnected) {
    const { signer } = useAccountsStore.getState();
    invariant(signer, "Failed to get a connected contract, no wallet signer was found");
    return new ethers.Contract(address, abi, signer);
  } else {
    const provider = getProvider(getNetwork());
    return new ethers.Contract(address, abi, provider);
  }
}

/**
 * Returns an ethers contract instance.
 * @param name - The name of the contract. An address and abi must exist in `chaindata/` for the current network.
 * @param tryConnected - Should we try to connect a wallet signer to the contract
 * (a wallet must be connected, otherwise this will throw). Defaults to false.
 */
export async function getContract(name: string, tryConnected = false): Promise<ethers.Contract> {
  const { address, abi } = await resolveAddressAndAbi(name);

  if (tryConnected) {
    const { signer } = useAccountsStore.getState();
    invariant(signer, "Failed to get a connected contract, no wallet signer was found");
    return new ethers.Contract(address, abi, signer);
  } else {
    const provider = getProvider(getNetwork());
    return new ethers.Contract(address, abi, provider);
  }
}

let testchainVersion: string;
export async function getTestchainVersion(): Promise<string> {
  if (testchainVersion) return testchainVersion;
  const versioningContract = new ethers.Contract(
    VERSIONING_CONTRACT,
    ["function version() view external returns (string memory)"],
    getProvider(getNetwork())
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
