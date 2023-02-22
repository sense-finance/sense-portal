import { ethers } from "ethers";
import useAccountsStore from "@/stores/accounts";

import { SupportedNetworks, TOS_MESSAGE } from "@/lib/constants";
import { getNetwork, getVersion, isTestchain, getProvider } from "@/lib/network";
import globalLog from "@/lib/logger";
import { hasSignedToS, submitToSSignature } from "./api/backend";

const log = globalLog.getLogger("contracts.ts");

interface AbiCache {
  [version: string]: { [abiName: string]: ethers.ContractInterface };
}

const abiCache: AbiCache = {};

const abiOverrides: { [name: string]: ethers.ContractInterface } = {};
export function test__setAbiOverride(name: string, abi: ethers.ContractInterface): void {
  console.log("set abi over", name, abi);
  abiOverrides[name] = abi;
}
export function test__clearAbiOverride(name: string): void {
  delete abiOverrides[name];
}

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
  console.log("override", name, abiOverrides);
  if (abiOverrides[name]) return abiOverrides[name];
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
  console.log("set address override", name, address, addressOverrides);
  addressOverrides[name] = address;
}
export function test__clearAddressOverride(name: string): void {
  delete addressOverrides[name];
}

export async function findAddress(name: string, network: SupportedNetworks): Promise<string> {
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
  console.log(abiName, abi, "abi");

  if (tryConnected) {
    const { signer } = useAccountsStore.getState();
    return createContractWithToSSigning(address, abi, signer);
  } else {
    const provider = getProvider(getNetwork());
    return createContractWithToSSigning(address, abi, provider);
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
      return createContractWithToSSigning(address, abi, signer);
    } else {
      const provider = getProvider(getNetwork());
      return createContractWithToSSigning(address, abi, provider);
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

function createContractWithToSSigning(
  address: string,
  abi: ethers.ContractInterface,
  signerOrProvider?: ethers.Signer | ethers.providers.Provider
): ethers.Contract {
  const contract = new ethers.Contract(address, abi, signerOrProvider);

  // We're proxying off a new object because ethers.Contract is non-writable and non-configurable.
  const proxy = new Proxy(
    {},
    {
      getOwnPropertyDescriptor(_target, prop) {
        return Reflect.getOwnPropertyDescriptor(contract, prop);
      },
      get(_target, prop, receiver) {
        if (prop === "constructor") return ethers.Contract;
        if (prop in contract.functions) {
          return checkToSSignatureBeforeCall(contract, Reflect.get(contract, prop, receiver));
        }
        return Reflect.get(contract, prop, receiver);
      },
    }
  ) as ethers.Contract;

  return proxy;
}

const tosSigningCache: { [accountName: string]: boolean } = {};
function checkToSSignatureBeforeCall<T>(
  contract: ethers.Contract,
  func: ethers.ContractFunction<T>
): ethers.ContractFunction<T> {
  return async (...args) => {
    if (!contract.signer) {
      return func(...args); // ethers will handle the lack of signer if necessary
    }
    const address = await contract.signer.getAddress();
    const hasSigned = tosSigningCache[address] || (await hasSignedToS(address));
    tosSigningCache[address] = hasSigned;

    if (!hasSigned) {
      try {
        const sig = await contract.signer.signMessage(TOS_MESSAGE);
        await submitToSSignature(address, sig);
      } catch (e) {
        throw new Error(`Please sign the Terms of Service to continue using the Sense Portal.`);
      }
    }

    return func(...args);
  };
}
