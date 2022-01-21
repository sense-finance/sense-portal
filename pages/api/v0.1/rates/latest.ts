import { NextApiRequest, NextApiResponse } from "next";

import { getKnex } from "@/lib/api/knex";
import withApiHandler from "@/lib/api/withApiHandler";

export default withApiHandler(async (req: NextApiRequest, res: NextApiResponse) => {
  const tickers = typeof req.query.tickers === "string" ? [req.query.tickers] : req.query.tickers;

  const knex = getKnex();
  const rows = await knex("rates")
    .select("rates.*")
    .where((builder) => tickers.reduce((builder, ticker) => builder.orWhere("rates.ticker", ticker), builder))
    .where("rates.timestamp", knex("rates").max("timestamp"));

  if (!rows) {
    res.status(404).json({ error: `Unable to select a rate for tickers ${tickers}` });
  } else {
    res.setHeader("Cache-Control", "max-age: 5");
    res.status(200).json(rows);
  }
});
