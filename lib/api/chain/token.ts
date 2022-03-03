import BigNumber from "bignumber.js";
import { ethers } from "ethers";
import { isAddress } from "ethers/lib/utils";

import { getContract, getContractByAddressAndAbi, findAddress } from "@/lib/contracts";
import { getNetwork } from "@/lib/network";
import { FALLBACK_DECIMALS } from "@/lib/constants";
import { ethersToBn } from "@/lib/bignumber";
import { SeriesInitialized } from "@/types/models";

export async function getWalletBalance(
  tokens: string[],
  user?: string
): Promise<{ [token: string]: { balance: BigNumber; decimals: number } }> {
  if (!user) return {};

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

  const bnTotalSupply = ethersToBn(totalSupply);
  const bnDec = ethersToBn(decimals ?? FALLBACK_DECIMALS);

  return bnTotalSupply.div(new BigNumber(10).pow(bnDec));
}

export async function getBalance(tokenAddress: string, user?: string): Promise<[BigNumber, BigNumber]> {
  const contract = await getContractByAddressAndAbi(tokenAddress, "Token");
  const [balance, decimals] = await Promise.all([contract.balanceOf(user), contract.decimals()]);
  const bnBalance = ethersToBn(balance);
  const bnDec = ethersToBn(decimals ?? FALLBACK_DECIMALS);

  return [bnBalance.div(new BigNumber(10).pow(bnDec)), bnDec];
}

export async function getAllowance(
  accountAddress: string,
  tokenAddress: string
): Promise<[BigNumber, BigNumber]> {
  const [periphery, contract] = await Promise.all([
    getContract("Periphery"),
    getContractByAddressAndAbi(tokenAddress, "Token"),
  ]);
  const [allowance, decimals] = await Promise.all([
    contract.allowance(accountAddress, periphery.address),
    contract.decimals(),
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

export async function getAdapterCap(series: SeriesInitialized): Promise<BigNumber> {
  const [divider, target] = await Promise.all([
    getContract("Divider"),
    getContractByAddressAndAbi(series.target, "Token"),
  ]);
  const [meta, decimals] = await Promise.all([divider.adapterMeta(series.adapter), target.decimals()]);

  return ethersToBn(meta.guard, decimals ?? FALLBACK_DECIMALS);
}
