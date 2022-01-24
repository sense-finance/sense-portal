import { NextApiRequest, NextApiResponse } from "next";
import invariant from "tiny-invariant";
import { dayjs } from "@/lib/dayjs";

import { getKnex } from "@/lib/api/knex";
import withApiHandler from "@/lib/api/withApiHandler";

export default withApiHandler(async (req: NextApiRequest, res: NextApiResponse) => {
  const symbol = req.query.symbol as string;

  invariant(symbol, "Missing query param(s)");
  const from = dayjs().subtract(1, "hour").toISOString();

  const knex = getKnex();
  const priceSubquery = knex("prices")
    .select("ticker", knex.raw("(max(price) + min(price)) / 2 as price"))
    .groupBy("ticker")
    .where("timestamp", ">", from);
  const row = await knex("rates")
    .with("avg_prices", priceSubquery)
    .join("avg_prices", "avg_prices.ticker", "=", "rates.underlying")
    .select("rates.*", "avg_prices.price")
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
