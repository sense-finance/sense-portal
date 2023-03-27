import { getAddress } from "ethers/lib/utils";

import { Token } from "@/types/models";
import { ETH_ADDR } from "@/lib/constants";
import { fetchJson } from ".";

type ChainId = number;
interface CoingeckoToken {
  chainId: ChainId;
  address: string;
  name: string;
  symbol: string;
  decimals: number;
  logoURI: string;
}

let tokenMap: Record<string, Token>;
function toTokenMap(tokens: Token[]): Record<string, Token> {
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

export const ETH_TOKEN_LOGO_URI = "https://tokens.1inch.io/0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee.png";
function toToken(token: CoingeckoToken): Token {
  return {
    ...token,
    address: getAddress(token.address),
    // `thumb` is too low quality.
    logoURI: token.logoURI ? token.logoURI.replace("thumb", "small") : ETH_TOKEN_LOGO_URI,
  };
}

const RAW_TOKENS_URL = "https://tokens.coingecko.com/uniswap/all.json";
// Contracts that are not ERC20 compliant, but are still exposed by the coingecko API.
const UNSUPPORTED_TOKEN_ADDRESSES = [
  "0xc19b6a4ac7c7cc24459f08984bbd09664af17bd1",
  "0x84119cb33e8f590d75c2d6ea4e6b0741a7494eda",
  "0x23581767a106ae21c074b2276d25e5c3e136a68b",
  "0x1da4858ad385cc377165a298cc2ce3fce0c5fd31",
  "0xE22910D04bDc9d55570f3BC52E786b49DddF37b4",
].map((t) => t.toLowerCase());
let tokens: Token[];
export async function getAllTokens(): Promise<Record<string, Token>> {
  if (!tokens) {
    const response = await fetchJson(RAW_TOKENS_URL);
    tokens = response.tokens
      .filter((t: CoingeckoToken) => t.chainId === 1) // Only mainnet tokens.
      .filter((t: CoingeckoToken) => !UNSUPPORTED_TOKEN_ADDRESSES.includes(t.address.toLowerCase()))
      .map(toToken);

    // Add ETH.
    tokens.push({
      address: ETH_ADDR,
      name: "Ether",
      symbol: "ETH",
      decimals: 18,
      logoURI: ETH_TOKEN_LOGO_URI,
    });
  }
  return toTokenMap(tokens);
}
