import { getContract, getNetwork, getProvider } from "@/lib/network";
import BigNumber from "bignumber.js";
import { ethers } from "ethers";
import { SeriesInitialized } from "@/types/series";
import { findAbi } from "../chaindata/contracts";

const getBalance = async (token: string, user?: string): Promise<string> => {
  const contract = await getContract(token);
  const balance = await contract.balanceOf(user);
  return ethers.utils.formatUnits(balance, 8);
};

const getAllowance = async (token: string, owner: string, spender: string): Promise<BigNumber> => {
  const contract = await getContract(token, true);
  const allowance = await contract.allowance(owner, spender);
  return allowance;
};

// Function to get the rate for swapping between two tokens.
// @param fromToken: string - the token to swap from
// @param toToken: "zero" | "claim" - the token to swap to
//
// @returns BigNumber - the rate of the swap
//
// @example
// ```
// getSwapRate("0x0d8775f648430679a709e98d2b0cb6250d2887ef", "0x6b175474e89094c44da98b954eedeac495271d0f")
// ```
const getSwapRate = async (
  series: SeriesInitialized,
  fromToken: string,
  toToken: "zero" | "claim"
): Promise<BigNumber> => {
  const factoryContract = await getContract("MockFactory", true);
  const eventFilter = factoryContract.filters.AdapterDeployed();
  const addresses = await factoryContract.queryFilter(eventFilter);
  const decodedAddresses = addresses.map((a) => a.decode?.(a.data, a.topics));
  const adapterAbi = await findAbi("Adapter", "v0.2");

  const provider = getProvider(getNetwork());
  const contracts = decodedAddresses.map((da) => new ethers.Contract(da[0], adapterAbi, provider));

  let adapter;
  for (let i = 0; i < contracts.length; i++) {
    const symbol = (await contracts[i].symbol()).replace(/-adapter$/, "");
    if (symbol === fromToken) {
      adapter = contracts[i];
    }
  }

  const targetToUnderlying = await adapter.callStatic.scale();
  const underlying = await adapter.underlying();
  const peripheryContract = await getContract("Periphery", true);
  const underlyingToAsset = await peripheryContract.price(underlying, series[toToken]);
  return targetToUnderlying.mul(underlyingToAsset);
};

// Function to get the initialized series from the `Divider` contract.
// @param targetAddress -  the address of the target token to filter by.
//
// @returns Promise<unknown> - the initialized series
const getSeries = async (targetAddress: string): Promise<SeriesInitialized[]> => {
  const divider = await getContract("Divider");
  const eventFilter = divider.filters.SeriesInitialized(null, null, null, null, null, targetAddress);
  const series = await divider.queryFilter(eventFilter);
  return series.map((s) => s.decode?.(s.data, s.topics));
};

export default {
  getAllowance,
  getBalance,
  getSeries,
  getSwapRate,
};
