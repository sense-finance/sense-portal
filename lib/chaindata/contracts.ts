import { ethers } from "ethers";
import invariant from "tiny-invariant";

import { SupportedNetworks } from "../constants";
import { getNetwork } from "../network";

const contracts = {
  [SupportedNetworks.ETH_MAINNET]: {
    cDAI: { address: "0x5d3a536E4D6DbD6114cc1Ead35777bAB948E3643", abiName: "cToken" },
  },

  [SupportedNetworks.ETH_KOVAN]: {
    cDAI: { address: "0xf0d0eb522cfa50b716b3b1604c4f0fa6f04376ad", abiName: "cToken" },
  },
};

export async function resolveAddressAndAbi(
  name: string
): Promise<{ address: string; abi: ethers.ContractInterface }> {
  const network = getNetwork();

  if (network === SupportedNetworks.ETH_LOCALHOST) {
    // get the tag from the most recently spun up testchain
    const { tag } = await import("./localhost/cache.json").then((module) => module.default);
    invariant(tag !== null, `Metadata for local testchain not found, is there one running?`);

    // try based on tag. If that fails, try the general abis
    const abi = await import(`./localhost/${tag}/abis/${name}.json`).then((module) => module.default);

    const addresses = await import(`./localhost/${tag}/addresses.json`).then((module) => module.default);
    const address = addresses[name];

    return { address, abi };
    // invariant(tag !== null, `Contracts for network ${network} not found`);
  } else {
    const contractsForNetwork = contracts[network];
    invariant(contractsForNetwork !== null, `Contracts for network ${network} not found`);

    const contractData = contractsForNetwork?.[name];
    invariant(!!contractData, `Failed to find address for contract ${name} on network ${network}`);

    const { address, abiName } = contractData;

    const abi = await import(`./abis/${abiName}.json`).then((module) => module.default);
    invariant(!!abi, `Failed to find abi named ${abiName} for contract ${name} on network ${network}`);
    return { address, abi };
  }
}
