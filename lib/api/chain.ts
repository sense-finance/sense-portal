import { getContract } from "@/lib/network";
import { ethers } from "ethers";

const getBalance = async (token: string, user?: string): Promise<string> => {
  const contract = await getContract(token);
  const balance = await contract.balanceOf(user);
  return ethers.utils.formatUnits(balance, 8);
};

export default {
  getBalance,
};
