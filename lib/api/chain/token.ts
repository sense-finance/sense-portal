import BigNumber from "bignumber.js";
import { ethers } from "ethers";
import { getAddress, isAddress } from "ethers/lib/utils";

import { getContract, getContractByAddressAndAbi, findAddress } from "@/lib/contracts";
import { getNetwork } from "@/lib/network";
import { FALLBACK_DECIMALS } from "@/lib/constants";
import { ethersToBn } from "@/lib/bignumber";
import { fetchJson } from "..";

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

type ChainId = number;
interface RawToken {
  chainId: ChainId;
  address: string;
  name: string;
  symbol: string;
  decimals: number;
  logoURI: string;
}

export type Token = Omit<RawToken, "chainId">;

let tokenMap: Record<string, Token>;
function toTokenMap(tokens: RawToken[]): Record<string, Token> {
  if (!tokenMap) {
    tokenMap = tokens.reduce((acc, token) => {
      return {
        ...acc,
        [token.address]: token,
      };
    }, {});
  }
  return tokenMap;
}

const RAW_TOKENS_URL = "https://tokens.coingecko.com/uniswap/all.json";
let tokens: RawToken[];
export async function getAllTokens(): Promise<Record<string, Token>> {
  if (!tokens) {
    const response = await fetchJson(RAW_TOKENS_URL);
    tokens = response.tokens
      .filter((t: RawToken) => t.chainId === 1) // Only mainnet tokens.
      .map((t: RawToken) => ({
        ...t,
        address: getAddress(t.address),
        // Thumb is too low quality. There are some tokens without a logoURI.
        logoURI: t.logoURI ? t.logoURI.replace("thumb", "small") : undefined,
      }));
  }
  return toTokenMap(tokens);
}
