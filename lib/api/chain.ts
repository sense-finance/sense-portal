import { getContract } from "@/lib/network";
import { ethers } from "ethers";

const getBalance = async (token: string, user?: string): Promise<string> => {
  const contract = await getContract(token);
  const balance = await contract.balanceOf(user);
  return ethers.utils.formatUnits(balance, 8);
};

const getAllowance = async (token: string, owner: string, spender: string): Promise<string> => {
  const contract = await getContract(token);
  const isApprovedAccount = await contract.allowance(owner, spender);
  return isApprovedAccount;
};

export default {
  getBalance,
  getAllowance,
};
