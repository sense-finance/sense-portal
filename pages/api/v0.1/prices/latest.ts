import { NextApiRequest, NextApiResponse } from "next";

import withApiHandler from "@/lib/api/withApiHandler";
import { fetchJson } from "ethers/lib/utils";
import { DEFI_LLAMA_LATEST_PRCE_ENDPOINT } from "@/lib/constants";

export default withApiHandler(async (req: NextApiRequest, res: NextApiResponse) => {
  if (!req.query.tokenAddresses)
    return res.status(400).json({ error: "Missing query parameter tokenAddresses" });
  if (req.query.tokenAddresses === "") return res.status(200).json([]);
  const tokenAddresses =
    typeof req.query.tokenAddresses === "string" ? [req.query.tokenAddresses] : req.query.tokenAddresses;

  const { coins } = await fetchJson(
    `${DEFI_LLAMA_LATEST_PRCE_ENDPOINT}${tokenAddresses.map((t) => `ethereum:${t},`)}`
  );

  if (!coins) {
    res.status(404).json({ error: `Unable to get prices for tickers ${tokenAddresses}` });
  } else {
    const coinsObjs: { symbol: string; price: number }[] = Object.values(coins);
    const prices = coinsObjs.reduce((acc, c) => {
      acc[c.symbol] = c.price;
      return acc;
    }, {});
    res.setHeader("Cache-Control", "max-age: 5");
    res.status(200).json(prices);
  }
});
