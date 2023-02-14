import BigNumber from "bignumber.js";
import { ethers } from "ethers";
import { getAddress, isAddress } from "ethers/lib/utils";

import { getContract, getContractByAddressAndAbi, findAddress } from "@/lib/contracts";
import { getNetwork, getProvider } from "@/lib/network";
import { ETH_ADDR, FALLBACK_DECIMALS } from "@/lib/constants";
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
// Contracts that are not ERC20 compliant, but are exposed by the coingecko API.
const UNSUPPORTED_TOKEN_ADDRESSES = [
  "0xc19b6a4ac7c7cc24459f08984bbd09664af17bd1",
  "0x84119cb33e8f590d75c2d6ea4e6b0741a7494eda",
  "0x23581767a106ae21c074b2276d25e5c3e136a68b",
  "0x1da4858ad385cc377165a298cc2ce3fce0c5fd31",
];
let tokens: RawToken[];
export async function getAllTokens(): Promise<Record<string, Token>> {
  if (!tokens) {
    const response = await fetchJson(RAW_TOKENS_URL);
    tokens = response.tokens
      .filter((t: RawToken) => t.chainId === 1) // Only mainnet tokens.
      .filter((t: RawToken) => !UNSUPPORTED_TOKEN_ADDRESSES.includes(t.address.toLowerCase()))
      .map((t: RawToken) => ({
        ...t,
        address: getAddress(t.address),
        // Thumb is too low quality.
        logoURI: t.logoURI ? t.logoURI.replace("thumb", "small") : undefined,
      }));

    // Add ETH.
    tokens.push({
      chainId: 1,
      address: ETH_ADDR,
      name: "Ether",
      symbol: "ETH",
      decimals: 18,
      logoURI: "https://tokens.1inch.io/0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee.png",
    });
  }
  return toTokenMap(tokens);
}
