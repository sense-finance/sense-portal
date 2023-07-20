// ***********************************************************
// 0x API Integration File
//
// Based on the following references:
// https://docs.0x.org/0x-api-swap/api-references
// https://docs.0x.org/0x-api-swap/api-references/get-swap-v1-quote
//
// ***********************************************************
// Important notes:
// - All token amounts are sent in amounts of the smallest level of precision (base units).
// (e.g if a token has 18 decimal places, selling 1 unit of the token would
// show up as selling 1000000000000000000 base units by this API).
// - All addresses are sent as lower-case (non-checksummed) Ethereum addresses
// with the 0x prefix.
// - We only use the `get-swap-v1-quote` endpoint because to ensure RFQ-T liquidity
// we need to add extra config to the query. This means that we get the quote without
// locking-up capital. See more details here:
// https://docs.0x.org/0x-api-swap/api-references/get-swap-v1-quote#ensure-rfq-t-liquidity
// - We swap to underlying and from underlying to take advantage of higher liquidity since
// target tokens usually have less liquidity than their underlying tokens.
//
// ***********************************************************

import { Address } from "@/types/models";
import { getNetwork } from "@/lib/network";
import { SupportedNetworks } from "@/lib/constants";
import { Either, left, map, right } from "@/lib/either";
import { fetchJson } from ".";
import globalLog from "@/lib/logger";
import { getContract } from "../contracts";
import { ethers } from "ethers";
import { isTokenFromSeries } from "../utils";

const log = globalLog.getLogger("lib/api/quotes.ts");

// We only include params that Sense uses.
export interface QuoteRequest {
  // Address of the token on the sell side of the trade.
  sellToken: Address;
  // Address of the token on the buy side of the trade.
  buyToken: Address;
  // A number between 0 and 1 that represents the maximum slippage allowed.
  // Defaults to 0.01 (1%).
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
  // Either `sellAmount` or `buyAmount` must be specified.
  // Specifying sellAmount is the recommended way to interact with 0xAPI
  // as it covers all on-chain sources. Sense always uses `sellAmount`.
  sellAmount: string;
}

export const ZERO_EX_PREFIXES = {
  [SupportedNetworks.ETH_MAINNET]: "",
  [SupportedNetworks.ETH_GOERLI]: "goerli.",
} as const;

export const getZeroExApiURL = (network: SupportedNetworks): string =>
  `https://${ZERO_EX_PREFIXES[network] ?? ""}api.0x.org`;

export function getURLFromRequest(request: QuoteRequest, endpoint: "price" | "quote"): string {
  const network = getNetwork();
  const api = getZeroExApiURL(network);
  const queryString = new URLSearchParams(Object.entries(request));
  return `${api}/swap/v1/${endpoint}?${queryString}`;
}

export interface QuoteResponse {
  // The price of `sellToken` in `buyToken`.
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
  guaranteedPrice: string;
  allowanceTarget: Address;
  to: Address;
  data: string;
}

async function fetchQuote(request: QuoteRequest): Promise<Either<string, QuoteResponse>> {
  try {
    const response = await fetchJson(getURLFromRequest(request, "quote"), {
      headers: { "0x-api-key": process.env.NEXT_PUBLIC_ZERO_EX_API_KEY! },
    });
    return right(response);
  } catch (error) {
    log.error("Error getting quote", error);
    return left(error);
  }
}

type SellToken = Address;
type BuyToken = Address;
type SellAmount = string;
type AllowanceTarget = Address;
type To = Address;
type Data = string;
export type Quote =
  | [SellToken, BuyToken, AllowanceTarget, To, Data]
  | [SellToken, BuyToken, SellAmount, AllowanceTarget, To, Data];

interface GetQuoteParams {
  sellToken: Address;
  buyToken: Address;
  sellAmount: string;
  slippagePercentage?: number;
}

export async function getQuoteFromZeroEx({
  sellToken,
  buyToken,
  sellAmount,
  slippagePercentage = 0.01,
}: GetQuoteParams): Promise<Either<string, QuoteResponse>> {
  const peripheryContract = await getContract("Periphery");
  const request = {
    sellToken,
    buyToken,
    slippagePercentage,
    enableSlippageProtection: true,
    affiliateAddress: peripheryContract.address,
    sellAmount,
  };

  return fetchQuote(request);
}

interface WithSeriesTokens {
  seriesTokens?: {
    underlying: Address;
    target: Address;
  };
}

export function summarizeQuote(
  sellAmount: string,
  excludeSellAmount?: boolean
): (quote: QuoteResponse) => Quote {
  return function (quote: QuoteResponse): Quote {
    return excludeSellAmount
      ? [quote.sellTokenAddress, quote.buyTokenAddress, quote.allowanceTarget, quote.to, quote.data]
      : [
          quote.sellTokenAddress,
          quote.buyTokenAddress,
          sellAmount,
          quote.allowanceTarget,
          quote.to,
          quote.data,
        ];
  };
}

interface GetSellQuoteParams extends WithSeriesTokens {
  sellToken: Address;
  sellAmount: string;
  slippagePercentage?: number;
  excludeSellAmount?: boolean;
}

export async function getSellQuote({
  seriesTokens = { underlying: ethers.constants.AddressZero, target: ethers.constants.AddressZero },
  sellToken,
  sellAmount,
  slippagePercentage = 0.01,
  excludeSellAmount = false,
}: GetSellQuoteParams): Promise<Either<string, Quote>> {
  if (isTokenFromSeries(sellToken, seriesTokens)) {
    return right(
      excludeSellAmount
        ? [
            sellToken,
            ethers.constants.AddressZero,
            ethers.constants.AddressZero,
            ethers.constants.AddressZero,
            "0x",
          ]
        : [
            sellToken,
            ethers.constants.AddressZero,
            sellAmount,
            ethers.constants.AddressZero,
            ethers.constants.AddressZero,
            "0x",
          ]
    );
  }

  const quoteResponse = await getQuoteFromZeroEx({
    sellToken,
    buyToken: seriesTokens.underlying,
    sellAmount,
    slippagePercentage,
  });
  return map(quoteResponse, summarizeQuote(sellAmount, excludeSellAmount));
}

interface GetBuyQuoteParams extends WithSeriesTokens {
  buyToken: Address;
  sellAmount: string;
  slippagePercentage?: number;
  excludeSellAmount?: boolean;
}

export async function getBuyQuote({
  seriesTokens = { underlying: ethers.constants.AddressZero, target: ethers.constants.AddressZero },
  buyToken,
  sellAmount,
  slippagePercentage = 0.01,
  excludeSellAmount = false,
}: GetBuyQuoteParams): Promise<Either<string, Quote>> {
  if (isTokenFromSeries(buyToken, seriesTokens)) {
    return right(
      excludeSellAmount
        ? [
            ethers.constants.AddressZero,
            buyToken,
            ethers.constants.AddressZero,
            ethers.constants.AddressZero,
            "0x",
          ]
        : [
            ethers.constants.AddressZero,
            buyToken,
            sellAmount,
            ethers.constants.AddressZero,
            ethers.constants.AddressZero,
            "0x",
          ]
    );
  }

  const quoteResponse = await getQuoteFromZeroEx({
    sellToken: seriesTokens.underlying,
    buyToken,
    sellAmount,
    slippagePercentage,
  });
  return map(quoteResponse, summarizeQuote(sellAmount, excludeSellAmount));
}
