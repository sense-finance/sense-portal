import { ethers } from "ethers";
import useAccountsStore from "@/stores/accounts";

import { SupportedNetworks } from "@/lib/constants";
import { getNetwork, getVersion, isTestchain, getProvider } from "@/lib/network";
import globalLog from "@/lib/logger";

const log = globalLog.getLogger("contracts.ts");

interface AbiCache {
  [version: string]: { [abiName: string]: ethers.ContractInterface };
}

const abiCache: AbiCache = {};

async function _findAbi(name: string, version: string): Promise<any> {
  // first look in the tag's deployment folder
  try {
    return await import(`./chaindata/abis/${version}/${name}.json`).then((module) => module.default);
  } catch (_) {
    // oops, that didn't work. do nothing.
  }

  // next, look at the top-level abis, regardless of tag
  try {
    return await import(`./chaindata/abis/${name}.json`).then((module) => module.default);
  } catch (_) {
    throw new Error(`Failed to find abi for ${name} in ${version} dir`);
  }
}

export async function findAbi(name: string, version: string): Promise<ethers.ContractInterface> {
  if (abiCache[version] && abiCache[version][name]) {
    return abiCache[version][name];
  }

  try {
    const abi = await _findAbi(name, version);
    abiCache[version] = { [name]: abi };
    return abi;
  } catch (e) {
    log.warn(`Failed to find abi for ${name} in ${version} dir`);
    throw e;
  }
}

interface AddressesCache {
  [network: string]: {
    [version: string]: { [name: string]: string };
  };
}
const addressesCache: AddressesCache = {};

const addressOverrides: { [name: string]: string } = {};
export function test__setAddressOverride(name: string, address: string): void {
  addressOverrides[name] = address;
}

export async function findAddress(name: string, network: SupportedNetworks): Promise<string> {
  if (addressOverrides[name]) return addressOverrides[name];
  if (!addressesCache[network]) addressesCache[network] = {};
  const addressesByVersion = addressesCache[network];

  const version = await getVersion(network);

  if (!addressesByVersion[version]) {
    try {
      addressesByVersion[version] = await import(
        `./chaindata/addresses/${network}/${version}/addresses.json`
      ).then((module) => module.default);
    } catch (_) {
      log.warn(`Failed to find addresses file for contracts version ${version} on ${network}`);
    }
  }
  const addresses = addressesByVersion[version];
  let address = addresses?.[name];

  // Fallback to shared addresses on mainnet if we are mainnet, or on
  // a testchain as testchains are a fork of mainnet
  if (!address && (network === SupportedNetworks.ETH_MAINNET || isTestchain(network))) {
    if (!addressesCache[SupportedNetworks.ETH_MAINNET]) addressesCache[SupportedNetworks.ETH_MAINNET] = {};
    const mainnetCache = addressesCache[SupportedNetworks.ETH_MAINNET];
    if (!mainnetCache["shared"]) {
      mainnetCache["shared"] = await import(`./chaindata/addresses/eth-mainnet/shared/addresses.json`).then(
        (module) => module.default
      );
    }
    address = mainnetCache["shared"][name];
    // If we still don't have an address and we're on a testchain,
    // assume we want the mainnet addresses for the given version
    if (!address) {
      try {
        addressesByVersion[version] = await import(
          `./chaindata/addresses/eth-mainnet/${version}/addresses.json`
        ).then((module) => module.default);
      } catch (_) {
        log.warn(`Failed to find addresses file for contracts version ${version} on Mainnet`);
      }
      const addresses = addressesByVersion[version];
      address = addresses?.[name];
    }
  }

  if (address === undefined) throw new Error(`Failed to find address for ${name} on network ${network}`);
  return address;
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
  const version = await getVersion(getNetwork());
  const abi = await findAbi(abiName, version);

  if (tryConnected) {
    const { signer } = useAccountsStore.getState();
    return new ethers.Contract(address, abi, signer);
  } else {
    const provider = getProvider(getNetwork());
    return new ethers.Contract(address, abi, provider);
  }
}

export async function getContractBuilder(
  abiName: string
): Promise<(address: string, tryConnected?: boolean) => ethers.Contract> {
  const version = await getVersion(getNetwork());
  const abi = await findAbi(abiName, version);

  return (address: string, tryConnected = false) => {
    if (tryConnected) {
      const { signer } = useAccountsStore.getState();
      return new ethers.Contract(address, abi, signer);
    } else {
      const provider = getProvider(getNetwork());
      return new ethers.Contract(address, abi, provider);
    }
  };
}

/**
 * Returns an ethers contract instance.
 * @param name - The name of the contract. An address and abi must exist in `chaindata/` for the current network.
 * @param tryConnected - Should we try to connect a wallet signer to the contract
 * (a wallet must be connected, otherwise this will throw). Defaults to false.
 */
export async function getContract(name: string, tryConnected = false): Promise<ethers.Contract> {
  const address = await findAddress(name, getNetwork());
  return getContractByAddressAndAbi(address, name, tryConnected);
}
