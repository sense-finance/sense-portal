// ***********************************************************
// 0x API Integration File
//
// Based on the following references:
// https://docs.0x.org/0x-api-swap/api-references
// https://docs.0x.org/0x-api-swap/api-references/get-swap-v1-price
// https://docs.0x.org/0x-api-swap/api-references/get-swap-v1-quote
//
// ***********************************************************
// Important notes:
// - The `/swap/v1/price` endpoint is used to get the pricing information for
// a given pair of tokenized assets. We must only use `/swap/v1/quote` when we
// intend to fulfill the order on-chain. See more here:
// https://docs.0x.org/market-makers/docs/introduction#indicative-pricing-and-firm-quotes
// - All token amounts are sent in amounts of the smallest level of precision (base units).
// (e.g if a token has 18 decimal places, selling 1 unit of the token would
// show up as selling 1000000000000000000 base units by this API).
// - All addresses are sent as lower-case (non-checksummed) Ethereum addresses
// with the 0x prefix.
//
// ***********************************************************

import { Address } from "@/types/models";
import { getNetwork } from "@/lib/network";
import { SupportedNetworks } from "@/lib/constants";
import { Either, left, right } from "@/lib/either";
import { fetchJson } from ".";
import { ethers } from "ethers";

// We only include params that Sense uses.
interface BaseZapRequest {
  // Address of the token to send.
  sellToken: Address;
  // Address of the token to receive.
  buyToken: Address;
  // Maximum slippage allowed. Defaults to 0.01 (1%).
  slippagePercentage?: number;
  // The target gas price (in wei) for the swap transaction.
  // If the price is too low to achieve the quote, an error will be returned.
  gasPrice?: number;
  // An ETH address for which to attribute the trade for tracking
  // and analytics purposes.
  affiliateAddress?: Address;
  // If `enableSlippageProtection` is either not set or set to true, the
  // quote will be adjusted for MEV-aware slippage.
  enableSlippageProtection?: boolean;
}
// Either `sellAmount` or `buyAmount` must be specified.
// Specifying sellAmount is the recommended way to interact with 0xAPI
// as it covers all on-chain sources.
type SellRequest = { sellAmount: string };
type BuyRequest = { buyAmount: string };
type ZapRequest = (BaseZapRequest & SellRequest) | (BaseZapRequest & BuyRequest);

export const ZERO_EX_PREFIXES = {
  [SupportedNetworks.ETH_MAINNET]: "",
  [SupportedNetworks.ETH_GOERLI]: "goerli.",
} as const;

export const getZeroExApiURL = (network: SupportedNetworks): string =>
  `https://${ZERO_EX_PREFIXES[network] ?? ""}api.0x.org`;

const createQueryString = (params: ZapRequest | Record<string, unknown>): string => {
  return Object.entries(params)
    .map(([k, v]) => `${k}=${v}`)
    .join("&");
};

export function getURLFromRequest(request: ZapRequest, endpoint: "price" | "quote"): string {
  const network = getNetwork();
  const api = getZeroExApiURL(network);
  const queryString = createQueryString(request);
  return `${api}/swap/v1/${endpoint}?${queryString}`;
}

interface ZapResponse {
  // If buyAmount was specified in the request it provides the price of
  // `buyToken` in `sellToken` and vice versa.
  price: string;
  estimatedPriceImpact: string;
  gas: string;
  estimatedGas: string;
  gasPrice: string;
  buyTokenAddress: Address;
  sellTokenAddress: Address;
  buyAmount: string | undefined;
  sellAmount: string | undefined;
  sources: { name: string; proportion: string }[];
  sellTokenToEthRate: string;
  buyTokenToEthRate: string;
  expectedSlippage: string | null;
}

function isSellRequest(request: SellRequest | BuyRequest): request is SellRequest {
  return request.hasOwnProperty("sellAmount");
}

function buildRequest(
  sellToken: string,
  buyToken: string,
  amountData: { sellAmount: string } | { buyAmount: string },
  slippagePercentage: number
): ZapRequest {
  const baseRequest = {
    sellToken,
    buyToken,
    slippagePercentage,
    enableSlippageProtection: true,
    // TODO: Choose an affiliate address to get analytics.
    affiliateAddress: ethers.constants.AddressZero,
  };
  const request = isSellRequest(amountData)
    ? { ...baseRequest, sellAmount: amountData.sellAmount }
    : { ...baseRequest, buyAmount: amountData.buyAmount };

  return request;
}

export async function getZapPrice(
  sellToken: string,
  buyToken: string,
  amountData: { sellAmount: string } | { buyAmount: string },
  slippagePercentage: number
): Promise<Either<string, ZapResponse>> {
  const request = buildRequest(sellToken, buyToken, amountData, slippagePercentage);

  try {
    const response = await fetchJson(getURLFromRequest(request, "price"));
    return right(response);
  } catch (error) {
    return left(error);
  }
}

// Prefer using `getZapPrice` instead. This should only be used when we
// intend to fulfill the order on-chain.
export async function getQuotePrice(
  sellToken: string,
  buyToken: string,
  amountData: { sellAmount: string } | { buyAmount: string },
  slippagePercentage: number
): Promise<Either<string, ZapResponse>> {
  const request = buildRequest(sellToken, buyToken, amountData, slippagePercentage);

  try {
    const response = await fetchJson(getURLFromRequest(request, "quote"));
    return right(response);
  } catch (error) {
    return left(error);
  }
}
