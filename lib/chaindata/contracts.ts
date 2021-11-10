import { ethers } from "ethers";
import invariant from "tiny-invariant";

import { SupportedNetworks } from "@/lib/constants";
import { getNetwork } from "../network";

// mainnet and kovan addresses
const ADDRESSES = {
  [SupportedNetworks.ETH_MAINNET]: {
    cDAI: "0x5d3a536E4D6DbD6114cc1Ead35777bAB948E3643",
  },

  [SupportedNetworks.ETH_KOVAN]: {
    cDAI: "0xf0d0eb522cfa50b716b3b1604c4f0fa6f04376ad",
  },
};

// if a contract's abi can not be found by its name (`cDAI`, for ex), then this mapping
// is used to find an alternative, more general abi, that will work (`cToken`, for ex)
const ABI_FALLBACKS = {
  cDAI: "cToken",
  cETH: "cToken",
  "cDAI-AdminFeed": "AdminFeed",
  STABLE: "Token",
  Adapter: "BaseAdapter",
};

export async function findAbi(name: string, tag?: string): Promise<ethers.ContractInterface> {
  const network = getNetwork();
  const tagWithDefault = tag ?? (await import("./localhost/cache.json").then((module) => module.default)).tag;
  async function _findAbi(_name: string, _tag?: string): Promise<ethers.ContractInterface> {
    // if there's a tag, first look in the tag's deployment folder
    if (_tag) {
      try {
        return await import(`./localhost/${_tag}/abi/${_name}.json`).then((module) => module.default);
      } catch (_) {
        console.warn(`Failed to find abi ${_name} in ${_tag} dir`);
      }
    }

    // next, look at the top-level abis, regardless of tag
    try {
      return await import(`./abi/${_name}.json`).then((module) => module.default);
    } catch (_) {
      console.warn(`Failed to find address for ${_name} on network ${network}`);
      throw new Error();
    }
  }

  try {
    return await _findAbi(name, tagWithDefault);
  } catch (_) {
    // if we couldn't find the name, see if a fallback has been defined
    const fallbackName = ABI_FALLBACKS[name];
    // if there is one, search for it in the same way
    if (fallbackName) {
      return await _findAbi(fallbackName, tagWithDefault);
    } else {
      // if not, there's nothing else we can do here
      throw new Error(`Failed to find abi for ${name} on network ${network}`);
    }
  }
}

export async function resolveAddressAndAbi(
  name: string
): Promise<{ address: string; abi: ethers.ContractInterface }> {
  const network = getNetwork();
  if ([SupportedNetworks.ETH_LOCALHOST, SupportedNetworks.ETH_OBSIDIAN].includes(network)) {
    // get the tag from the most recently spun up testchain
    const { tag } = await import("./localhost/cache.json").then((module) => module.default);
    invariant(tag !== null, `Metadata for local testchain not found, is there one running?`);

    const abi = await findAbi(name, tag);

    const addresses = await import(`./localhost/${tag}/addresses.json`).then((module) => module.default);
    const address = addresses?.[name]?.address;
    invariant(address !== undefined, `Failed to find address for ${name} on network ${network}`);

    console.log(`Successfully resolved address and abi for ${name} on network ${network}`);
    return { address, abi };
  } else {
    const abi = await findAbi(name);

    const addresses = ADDRESSES[network];
    const address = addresses?.[name];
    invariant(address !== undefined, `Failed to find address for ${name} on network ${network}`);

    return { address, abi };
  }
}
