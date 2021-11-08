import BigNumber from "bignumber.js";
import invariant from "tiny-invariant";
import { ethers } from "ethers";

import { SeriesInitialized } from "@/types/series";
import { getAdapter } from "@/lib/chaindata/utils";
import { getContract } from "@/lib/network";

const getBalance = async (token: string, user?: string): Promise<[ethers.BigNumber, ethers.BigNumber]> => {
  const contract = await getContract(token);
  // Promise all the balance and decimals of token
  const [balance, decimals] = await Promise.all([contract.balanceOf(user), contract.decimals()]);
  return [balance, decimals];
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
  const adapter = await getAdapter(fromToken);

  // Handle not finding an Adapter for `fromToken`.
  invariant(adapter !== null, `No adapter found for ${fromToken}.`);

  const targetToUnderlying = await adapter.callStatic.scale();
  const underlying = await adapter.underlying();
  const peripheryContract = await getContract("Periphery", true);
  const underlyingToAsset = await peripheryContract.price(underlying, series[toToken]);
  const swapRate: ethers.BigNumber = targetToUnderlying
    .mul(underlyingToAsset)
    .div(ethers.BigNumber.from((1e18).toString()));
  return new BigNumber(swapRate.toString());
};

// Function to get the initialized series from the `Divider` contract.
// @param target -  the name of the target token.
//
// @returns Promise<unknown> - the initialized series
const getSeries = async (target: string): Promise<SeriesInitialized[]> => {
  const divider = await getContract("Divider");
  const targetContract = await getContract(target);
  const eventFilter = divider.filters.SeriesInitialized(null, null, null, null, null, targetContract.address);
  const series = await divider.queryFilter(eventFilter);
  return series.map((s) => s.decode?.(s.data, s.topics));
};

export default {
  getAllowance,
  getBalance,
  getSeries,
  getSwapRate,
};
