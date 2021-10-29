import { getContract } from "@/lib/network";
import BigNumber from "bignumber.js";
import { ethers } from "ethers";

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
// @param toToken: string - the token to swap to
//
// @returns BigNumber - the rate of the swap
//
// @example
// ```
// getSwapRate("0x0d8775f648430679a709e98d2b0cb6250d2887ef", "0x6b175474e89094c44da98b954eedeac495271d0f")
// ```
const getRate = async (fromToken: string, toToken: string): Promise<BigNumber> => {
  const peripheryContract = await getContract("Periphery");
  const rate = await peripheryContract.price(fromToken, toToken);
  return rate;
};

export default {
  getAllowance,
  getBalance,
  getRate,
};
