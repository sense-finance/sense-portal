import { ethers } from "ethers";
import invariant from "tiny-invariant";

import { DEFAULT_TESTCHAIN_VERSION, SupportedNetworks } from "@/lib/constants";
import { getNetwork, getTestchainVersion } from "../network";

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
// is used to find an alternative, more general abi, that will work (`cToken`, for ex).
// NOTE: abis will be matched against expressions in array order, so we recommend making the
// regex as specific as possible to avoid false positives
const ABI_FALLBACKS: [RegExp, string][] = [
  [/^c[A-Z]+$/, "cToken"],
  [/^f[1-9]+-[A-Z]+$/, "cToken"],
  [/STABLE/, "Token"],
  [/Adapter/, "BaseAdapter"],
];

export async function findAbi(name: string, version?: string): Promise<ethers.ContractInterface> {
  const network = getNetwork();
  const versionWithDefault = version ?? (await getTestchainVersion());
  async function _findAbi(_name: string, _version?: string): Promise<ethers.ContractInterface> {
    // if there's a version tag, first look in the tag's deployment folder
    if (_version) {
      try {
        return await import(`./localhost/${_version}/abi/${_name}.json`).then((module) => module.default);
      } catch (_) {
        console.warn(`Failed to find abi ${_name} in ${_version} dir`);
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
    return await _findAbi(name, versionWithDefault);
  } catch (_) {
    // if we couldn't find the name, see if a fallback has been defined
    const fallbackName = ABI_FALLBACKS.find(([exp]) => exp.test(name))?.[1];
    // if there is one, search for it in the same way
    if (fallbackName) {
      return await _findAbi(fallbackName, versionWithDefault);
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
  const version = await getTestchainVersion();

  if (
    [SupportedNetworks.ETH_LOCALHOST, SupportedNetworks.ETH_OBSIDIAN, SupportedNetworks.ETH_OPAL].includes(
      network
    )
  ) {
    const abi = await findAbi(name, version);

    const addresses = await import(`./localhost/${version}/addresses.json`).then((module) => module.default);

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
