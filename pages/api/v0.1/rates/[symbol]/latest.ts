import { NextApiRequest, NextApiResponse } from "next";
import invariant from "tiny-invariant";

import { getKnex } from "@/lib/api/knex";
import withApiHandler from "@/lib/api/withApiHandler";

export default withApiHandler(async (req: NextApiRequest, res: NextApiResponse) => {
  const symbol = req.query.symbol as string;

  invariant(symbol, "Missing query param(s)");

  const knex = getKnex();

  const ratesRow = await knex("rates").where("ticker", symbol).orderBy("timestamp", "desc").first();
  if (!ratesRow) {
    res.status(404).json({ error: `Unable to select a rate for ticker ${symbol}` });
  } else {
    const { underlying } = ratesRow;
    const pricesRow = await knex("prices")
      .where("ticker", underlying)
      .orderBy("timestamp", "desc")
      .first("price");

    if (pricesRow === undefined) {
      // No price data for this underlying
      ratesRow.mktCap = null;
    } else {
      ratesRow.mktCap = ratesRow.tal * pricesRow.price;
    }

    delete ratesRow.tal;
    res.setHeader("Cache-Control", "max-age: 5");
    res.status(200).json(ratesRow);
  }
});
