import { getContract } from "@/lib/network";
import BigNumber from "bignumber.js";
import { ethers } from "ethers";

const getBalance = async (token: string, user?: string): Promise<string> => {
  const contract = await getContract(token);
  const balance = await contract.balanceOf(user);
  return ethers.utils.formatUnits(balance, 8);
};

const getAllowance = async (token: string, owner: string, spender: string): Promise<BigNumber> => {
  const contract = await getContract(token);
  const allowance = await contract.allowance(owner, spender);
  return new BigNumber(allowance);
};

export default {
  getBalance,
  getAllowance,
};
