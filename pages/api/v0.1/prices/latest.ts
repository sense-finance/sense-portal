import { NextApiRequest, NextApiResponse } from "next";
import { dayjs } from "@/lib/dayjs";

import { getRatesDb } from "@/lib/db";
import withApiHandler from "@/lib/api/withApiHandler";

export default withApiHandler(async (req: NextApiRequest, res: NextApiResponse) => {
  if (!req.query.tickers) return res.status(400).json({ error: "Missing query parameter tickers" });
  if (req.query.tickers === "") return res.status(200).json([]);
  const tickers = typeof req.query.tickers === "string" ? [req.query.tickers] : req.query.tickers;
  const from = dayjs().subtract(1, "hour").toISOString();
  const db = getRatesDb();

  const rows = await db("prices")
    .select("ticker", db.raw("(max(price) + min(price)) / 2 as price"))
    .max("timestamp")
    .where("timestamp", ">", from)
    .groupBy("ticker")
    .where((builder) => tickers.reduce((builder, ticker) => builder.orWhere("ticker", ticker), builder));

  if (!rows) {
    res.status(404).json({ error: `Unable to get prices for tickers ${tickers}` });
  } else {
    const prices = rows.reduce((acc, r) => {
      acc[r.ticker] = r.price;
      return acc;
    }, {});
    res.setHeader("Cache-Control", "max-age: 5");
    res.status(200).json(prices);
  }
});
