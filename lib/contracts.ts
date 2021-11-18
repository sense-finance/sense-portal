import { ethers } from "ethers";
import invariant from "tiny-invariant";
import useAccountsStore from "@/stores/accounts";

import { SupportedNetworks } from "@/lib/constants";
import { getNetwork, getVersion, isTestchain, getProvider } from "@/lib/network";

// mainnet and kovan addresses
const ADDRESSES = {
  [SupportedNetworks.ETH_MAINNET]: {
    cDAI: "0x5d3a536E4D6DbD6114cc1Ead35777bAB948E3643",
    cETH: "0x4ddc2d193948926d02f9b1fe9e1daa0718270ed5",
    cUSDC: "0x39aa39c021dfbae8fac545936693ac917d5e7563",
    cWBTC: "0xC11b1268C1A384e55C48c2391d8d480264A3A7F4",
    cUSDT: "0xf650c3d88d12db855b8bf7d11be6c55a4e07dcc9",
    cUNI: "0x35A18000230DA775CAc24873d00Ff85BccdeD550",
    cBAT: "0x6c8c6b02e7b2be14d4fa6022dfd6d75921d90e4e",
    cZRX: "0xb3319f5d18bc0d84dd1b4825dcde5d5f7266d407",
    cCOMP: "0x70e36f6BF80a52b3B46b3aF8e106CC0ed743E8e4",
    yvWETH: "0xa258c4606ca8206d8aa700ce2143d7db854d168c",
    yvUSDC: "0x5f18C75AbDAe578b483E5F43f12a39cF75b973a9",
    yvWBTC: "0xA696a63cc78DfFa1a63E9E50587C197387FF6C7E",
    yvYFI: "0xE14d13d8B3b85aF791b2AADD661cDBd5E6097Db1",
    yvDAI: "0xdA816459F1AB5631232FE5e97a05BBBb94970c95",
    yvUSDT: "0x7Da96a3891Add058AdA2E826306D812C638D87a7",
    "f6-USDC": "0xdb55B77F5E8a1a41931684Cf9e4881D24E6b6CC9",
    "f6-DAI": "0x989273ec41274C4227bCB878C2c26fdd3afbE70d",
    "f6-FRAX": "0x1531C1a63A169aC75A2dAAe399080745fa51dE44",
    "f6-DOLA": "0xf65155c9595f99bfc193caff0aab6e2a98cf68ae",
    "f6-FEI": "0x185ab80a77d362447415a5b347d7cd86ecacc87c",
    "f6-ALUSD": "0xe33928b720799127a052b65498b322a206351441",
    "f6-USDT": "0x8691927a91a032c23b895130074669f52cf6b1e7",
    "f8-TRIBE": "0xfd3300a9a74b3250f1b2abc12b47611171910b07",
    "f8-FEI": "0xd8553552f8868c1ef160eedf031cf0bcf9686945",
    "f8-DAI": "0x7e9ce3caa9910cc048590801e64174957ed41d43",
    "f8-ETH": "0xbb025d470162cc5ea24daf7d4566064ee7f5f111",
    "f9-RAI": "0x752f119bd4ee2342ce35e2351648d21962c7cafe",
    "f9-USDC": "0xdc81a91b5b4e056db3fe9f27f8a13be303810957",
    "f9-DAI": "0xbc71f553c70badf763de43ec02c4028ebc9f6194",
    "f18-DAI": "0x8e4e0257a4759559b4b1ac087fe8d80c63f20d19",
    "f18-USDC": "0x6f95d4d251053483f41c8718c30f4f3c404a8cf2",
    "f18-FEI": "0x17b1a2e012cc4c31f83b90ff11d3942857664efc",
    "f18-FRAX": "0x3e5c122ffa75a9fe16ec0c69f7e9149203ea1a5d",
    "f18-ETH": "0xfa1057d02a0c1a4885851e3f4fd496ee7d38f56e",
    "f18-sOHM": "0x6eda4b59bac787933a4a21b65672539cef6ec97b",
    stETH: "0xdfe66b14d37c77f4e9b180ceb433d1b164f0281d",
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

interface AbiCache {
  [version: string]: { [abiName: string]: ethers.ContractInterface };
}

const abiCache: AbiCache = {};

async function _findAbi(name: string, version: string): Promise<any> {
  // if there's a version tag, first look in the tag's deployment folder
  try {
    return await import(`./chaindata/localhost/${version}/abi/${name}.json`).then((module) => module.default);
  } catch (_) {
    // oops, that didn't work. do nothing.
  }

  // next, look at the top-level abis, regardless of tag
  try {
    return await import(`./chaindata/abi/${name}.json`).then((module) => module.default);
  } catch (_) {
    throw new Error();
  }
}

async function findAbi(name: string, version: string): Promise<ethers.ContractInterface> {
  if (abiCache[version] && abiCache[version][name]) {
    return abiCache[version][name];
  }

  try {
    const abi = await _findAbi(name, version);
    abiCache[version] = { [name]: abi };
    return abi;
  } catch (_) {
    // if we couldn't find the name, see if a fallback has been defined
    const fallbackName = ABI_FALLBACKS.find(([exp]) => exp.test(name))?.[1];
    // if there is one, search for it in the same way
    if (fallbackName) {
      const abi = await _findAbi(fallbackName, version);
      abiCache[version] = { [name]: abi };
      return abi;
    } else {
      // if not, there's nothing else we can do here
      throw new Error(`Failed to find abi for ${name} for version ${version}`);
    }
  }
}

interface AddressesCache {
  [network: string]: {
    [version: string]: { [name: string]: { address: string; abiName: string } };
  };
}
const addressesCache: AddressesCache = {};

export async function findAddress(name: string, network: SupportedNetworks): Promise<string> {
  if (isTestchain(network)) {
    if (!addressesCache[network]) addressesCache[network] = {};
    const addressesByVersion = addressesCache[network];

    const version = await getVersion(network);
    if (!addressesByVersion[version]) {
      addressesByVersion[version] = await import(`./chaindata/localhost/${version}/addresses.json`).then(
        (module) => module.default
      );
    }
    const addresses = addressesByVersion[version];
    const address = addresses?.[name]?.address;
    invariant(address !== undefined, `Failed to find address for ${name} on network ${network}`);
    return address;
  } else {
    const addresses = ADDRESSES[network];
    const address = addresses?.[name];
    invariant(address !== undefined, `Failed to find address for ${name} on network ${network}`);
    return address;
  }
}

async function findAddressAndAbi(
  name: string,
  version: string
): Promise<{ address: string; abi: ethers.ContractInterface }> {
  const [abi, address] = await Promise.all([findAbi(name, version), findAddress(name, getNetwork())]);
  return { abi, address };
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
  const version = await getVersion(getNetwork());
  const { address, abi } = await findAddressAndAbi(name, version);

  if (tryConnected) {
    const { signer } = useAccountsStore.getState();
    invariant(signer, "Failed to get a connected contract, no wallet signer was found");
    return new ethers.Contract(address, abi, signer);
  } else {
    const provider = getProvider(getNetwork());
    return new ethers.Contract(address, abi, provider);
  }
}

export const getAdapter = async (target: string): Promise<ethers.Contract | null> => {
  const version = await getVersion(getNetwork());
  const factoryContract = await getContract("MockFactory");
  const eventFilter = factoryContract.filters.AdapterDeployed();
  const addresses = await factoryContract.queryFilter(eventFilter);
  const decodedAddresses = addresses.map((a) => a.decode?.(a.data, a.topics));
  const adapterAbi = await findAbi("BaseAdapter", version);

  const provider = getProvider(getNetwork());
  const contracts = decodedAddresses.map((da) => new ethers.Contract(da[0], adapterAbi, provider));

  let adapter: ethers.Contract | null = null;
  for (let i = 0; i < contracts.length; i++) {
    const symbol = (await contracts[i].symbol()).replace(/-adapter$/, "");
    if (symbol === target) {
      adapter = contracts[i];
    }
  }

  return adapter;
};
