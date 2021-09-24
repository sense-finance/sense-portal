import { SupportedNetworks, DEFAULT_NETWORK } from "./constants";

export function networkToRpc(network: SupportedNetworks, nodeProvider?: "infura" | "alchemy") {
  switch (network) {
    case SupportedNetworks.ETH_MAINNET:
      if (nodeProvider === "alchemy") {
        return `https://eth-mainnet.alchemyapi.io/v2/${process.env.ALCHEMY_KEY}`;
      }
      return `https://mainnet.infura.io/v3/${process.env.INFURA_KEY}`;
    case SupportedNetworks.ETH_KOVAN:
      if (nodeProvider === "alchemy") {
        return `https://eth-kovan.alchemyapi.io/v2/${process.env.ALCHEMY_KEY}`;
      }
      return `https://kovan.infura.io/v3/${process.env.INFURA_KEY}`;
    case SupportedNetworks.ETH_TESTCHAIN:
      return "http://localhost:2000";
    default:
      if (nodeProvider === "alchemy") {
        return `https://eth-mainnet.alchemyapi.io/v2/${process.env.ALCHEMY_KEY}`;
      }
      return `https://mainnet.infura.io/v3/${process.env.INFURA_KEY}`;
  }
}

export function chainIdToNetworkName(chainId: number): SupportedNetworks {
  switch (chainId) {
    case 1:
      return SupportedNetworks.ETH_MAINNET;
    case 42:
      return SupportedNetworks.ETH_KOVAN;
    case 999:
      return SupportedNetworks.ETH_TESTCHAIN;
    case 1337:
      return SupportedNetworks.ETH_TESTCHAIN;
    default:
      throw new Error(`Unsupported chain id ${chainId}`);
  }
}

// make a snap judgement about which network to use so that we can immediately start loading state
function determineNetwork(): SupportedNetworks {
  if (typeof (global as any).__TESTCHAIN__ !== "undefined" && (global as any).__TESTCHAIN__) {
    // if the testhchain global is set, connect to the testchain
    return SupportedNetworks.ETH_TESTCHAIN;
  } else if (typeof window === "undefined") {
    // if not on the browser, connect to the default network
    // (eg when generating static pages at build-time)
    return DEFAULT_NETWORK;
  } else {
    // otherwise, to determine the network...
    // 1) check the URL
    if (window.location.pathname.includes("mainnet")) {
      return SupportedNetworks.ETH_MAINNET;
    } else if (window.location.pathname.includes("kovan")) {
      return SupportedNetworks.ETH_KOVAN;
    } else if (window.location.pathname.includes("testnet")) {
      return SupportedNetworks.ETH_TESTCHAIN;
    }
    // 2) check the browser provider if there is one
    if (typeof (window as any).ethereum !== "undefined") {
      const chainId = parseInt((window as any).ethereum.chainId);
      try {
        const providerNetwork = chainIdToNetworkName(chainId);
        return providerNetwork;
      } catch (err) {
        console.log(`Browser provider connected to unsupported network with id ${chainId}`);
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
