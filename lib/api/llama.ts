import { fetchJson } from "ethers/lib/utils";

const DEFI_LLAMA_LATEST_PRCE_ENDPOINT = "https://coins.llama.fi/prices/current/";

export async function getLatestPrices(tokenAddresses: string[]): Promise<{ [ticker: string]: number }> {
  if (tokenAddresses.length === 0) return {};
  const uniqueTokenAddresses = [...new Set(tokenAddresses)];

  const { coins } = await fetchJson(
    `${DEFI_LLAMA_LATEST_PRCE_ENDPOINT}${uniqueTokenAddresses.map((t) => `ethereum:${t},`)}`
  );

  const coinsObjs: { symbol: string; price: number }[] = Object.values(coins);
  const prices = coinsObjs.reduce((acc, c) => {
    acc[c.symbol] = c.price;
    return acc;
  }, {});

  return prices;
}
