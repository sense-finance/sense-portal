import { ethers } from "ethers";
import { getContract, getNetwork, getProvider } from "../network";
import { findAbi } from "./contracts";

const getAdapter = async (target: string): Promise<ethers.Contract | null> => {
  const factoryContract = await getContract("MockFactory", true);
  const eventFilter = factoryContract.filters.AdapterDeployed();
  const addresses = await factoryContract.queryFilter(eventFilter);
  const decodedAddresses = addresses.map((a) => a.decode?.(a.data, a.topics));
  const adapterAbi = await findAbi("Adapter", "v0.2");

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

export { getAdapter };
