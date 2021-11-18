import { NextApiRequest, NextApiResponse } from "next";
import invariant from "tiny-invariant";

import { getKnex } from "@/lib/api/knex";
import withApiHandler from "@/lib/api/withApiHandler";

export default withApiHandler(async (req: NextApiRequest, res: NextApiResponse) => {
  const symbol = req.query.symbol as string;

  invariant(symbol, "Missing query param(s)");

  const knex = getKnex();

  const row = await knex("rates")
    .join("prices", "prices.ticker", "=", "rates.underlying")
    .select("rates.*", "prices.price")
    .where("rates.ticker", symbol)
    .orderBy("rates.timestamp", "desc")
    .first();
  if (!row) {
    res.status(404).json({ error: `Unable to select a rate for ticker ${symbol}` });
  } else {
    row.mktCap = null;
    if (row.price) {
      row.mktCap = row.tal * row.price;
    }
    delete row.tal;
    res.setHeader("Cache-Control", "max-age: 5");
    res.status(200).json(row);
  }
});
