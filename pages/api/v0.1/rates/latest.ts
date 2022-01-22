import { NextApiRequest, NextApiResponse } from "next";
import { dayjs } from "@/lib/dayjs";

import { getKnex } from "@/lib/api/knex";
import withApiHandler from "@/lib/api/withApiHandler";

export default withApiHandler(async (req: NextApiRequest, res: NextApiResponse) => {
  if (!req.query.tickers) return res.status(400).json({ error: "Missing query parameter tickers" });
  if (req.query.tickers === "") return res.status(200).json([]);
  const tickers = typeof req.query.tickers === "string" ? [req.query.tickers] : req.query.tickers;
  const from = dayjs().subtract(1, "hour").toISOString();
  const knex = getKnex();

  const priceSubquery = knex("prices")
    .select("ticker")
    .avg("price as price")
    .max("timestamp")
    .where("timestamp", ">", from)
    .groupBy("ticker");

  const maxTimestampSubquery = knex("rates")
    .select("ticker")
    .max("timestamp")
    .groupBy("ticker")
    .where((builder) => tickers.reduce((builder, ticker) => builder.orWhere("rates.ticker", ticker), builder))
    .where("timestamp", ">", from);
  // TODO: can't just use max timestamp, need max-timestamp for each ticker
  const rows = await knex("rates")
    .with("max_times", maxTimestampSubquery)
    .with("recent_prices", priceSubquery)
    .select("rates.*", "recent_prices.price")
    .where((builder) => tickers.reduce((builder, ticker) => builder.orWhere("rates.ticker", ticker), builder))
    .andWhere("timestamp", ">", from)
    .rightJoin("max_times", (builder) =>
      builder.on("max_times.ticker", "=", "rates.ticker").andOn("max_times.max", "=", "rates.timestamp")
    )
    .leftJoin("recent_prices", "recent_prices.ticker", "=", "rates.underlying");

  if (!rows) {
    res.status(404).json({ error: `Unable to select a rate for tickers ${tickers}` });
  } else {
    res.setHeader("Cache-Control", "max-age: 5");
    res.status(200).json(rows);
  }
});
