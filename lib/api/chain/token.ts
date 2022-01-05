import BigNumber from "bignumber.js";
import { ethers } from "ethers";

import { getContract, getContractByAddressAndAbi, findAddress } from "@/lib/contracts";
import { getNetwork } from "@/lib/network";
import { FALLBACK_DECIMALS } from "@/lib/constants";
import { ethersToBn } from "@/lib/bignumber";

export async function getWalletBalance(
  tokens: string[],
  user?: string
): Promise<{ [token: string]: BigNumber }> {
  if (!user) return {};

  const network = getNetwork();
  const balances = await Promise.all(
    tokens.map(async (t) => {
      // TODO(andrea): clean this up. not very happy with this solution, but it
      // does work.
      try {
        const addr = await findAddress(t, network).then((a) => getBalance(a, user));
        return addr;
      } catch (_err) {
        return [new BigNumber(0), new BigNumber(1)];
      }
    })
  );
  return balances.reduce((acc, [balance, _decimals], i) => {
    const symbol = tokens[i];
    acc[symbol] = balance;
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
