import BigNumber from "bignumber.js";
import { ethers } from "ethers";
import { isAddress } from "ethers/lib/utils";

import { getContract, getContractByAddressAndAbi, findAddress } from "@/lib/contracts";
import { getNetwork, getProvider } from "@/lib/network";
import { ETH_ADDR, FALLBACK_DECIMALS } from "@/lib/constants";
import { ethersToBn } from "@/lib/bignumber";
import { Address } from "@/types/models";

export async function getWalletBalance(
  tokens: string[],
  user: string
): Promise<{ [token: string]: { balance: BigNumber; decimals: number } }> {
  const network = getNetwork();
  const addresses = await Promise.all(
    tokens.filter((t) => !!t).map((t) => (isAddress(t) ? t : findAddress(t, network).catch(() => undefined)))
  );
  const balances = await Promise.all(
    addresses.map(async (addr) => {
      return addr ? getBalance(addr, user) : [new BigNumber(0), new BigNumber(1)];
    })
  );
  return balances.reduce((acc, [balance, decimals], i) => {
    const symbol = tokens[i];
    acc[symbol] = { balance, decimals: decimals.toNumber() };
    return acc;
  }, {});
}

export async function getTotalSupply(tokenAddress: string): Promise<BigNumber> {
  const contract = await getContractByAddressAndAbi(tokenAddress, "Token");
  const [decimals, totalSupply] = await Promise.all([contract.decimals(), contract.totalSupply()]);
  return ethersToBn(totalSupply, decimals);
}

export async function getBalance(tokenAddress: string, address: string): Promise<[BigNumber, BigNumber]> {
  // If the token is ETH, then we just ask the provider for the balance.
  if (tokenAddress === ETH_ADDR) {
    const provider = getProvider(getNetwork());
    const balance = await provider.getBalance(address);
    const bnBalance = ethersToBn(balance);
    const bnDec = new BigNumber(18);
    return [bnBalance.div(new BigNumber(10).pow(bnDec)), bnDec];
  }

  const contract = await getContractByAddressAndAbi(tokenAddress, "Token");
  const [balance, decimals] = await Promise.all([contract.balanceOf(address), contract.decimals()]);
  const bnBalance = ethersToBn(balance);
  const bnDec = ethersToBn(decimals ?? FALLBACK_DECIMALS);

  return [bnBalance.div(new BigNumber(10).pow(bnDec)), bnDec];
}

export async function getAllowance(
  tokenAddress: string,
  accountAddress: string,
  contractInfo: { address?: string; abi: string } = { abi: "Periphery" }
): Promise<[BigNumber, BigNumber]> {
  const [tokenContract, contractAddress] = await Promise.all([
    getContractByAddressAndAbi(tokenAddress, "Token"),
    contractInfo.address ?? findAddress(contractInfo.abi, getNetwork()),
  ]);
  const [allowance, decimals] = await Promise.all([
    tokenContract.allowance(accountAddress, contractInfo.address ?? contractAddress),
    tokenContract.decimals(),
  ]);

  const bnAllowance = ethersToBn(allowance);
  const bnDec = ethersToBn(decimals ?? FALLBACK_DECIMALS);

  return [bnAllowance.div(new BigNumber(10).pow(bnDec)), bnDec];
}

export async function approveAllowance(tokenAddress: string): Promise<any> {
  const periphery = await getContract("Periphery");
  const token = await getContractByAddressAndAbi(tokenAddress, "Token", true);

  return token.approve(periphery.address, ethers.constants.MaxUint256);
}

export async function getPermit2Allowance(
  tokenAddress: Address,
  ownerAddress: Address,
  spenderAddress: Address
): Promise<[BigNumber, BigNumber]> {
  const [tokenContract, permit2Contract] = await Promise.all([
    getContractByAddressAndAbi(tokenAddress, "Token", true),
    await getContract("Permit2", true),
  ]);

  const [allowance, decimals] = await Promise.all([
    permit2Contract.allowance(ownerAddress, tokenAddress, spenderAddress),
    tokenContract.decimals(),
  ]);

  const bnAllowance = ethersToBn(allowance.amount);
  const bnDec = ethersToBn(decimals ?? FALLBACK_DECIMALS);

  return [bnAllowance.div(new BigNumber(10).pow(bnDec)), bnDec];
}
