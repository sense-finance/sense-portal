import { NextApiRequest, NextApiResponse } from "next";
import invariant from "tiny-invariant";

import { getKnex } from "@/lib/api/knex";
import withApiHandler from "@/lib/api/withApiHandler";

export default withApiHandler(async (req: NextApiRequest, res: NextApiResponse) => {
  const symbol = req.query.symbol as string;

  invariant(symbol, "Missing query param(s)");

  const knex = getKnex();
  const {
    rows: [rateRow],
  } = await knex.raw(`
    SELECT * FROM rates
    WHERE ticker = '${symbol}'
    ORDER BY timestamp DESC
    LIMIT 1;
  `);

  invariant(!!rateRow, `Unable to select a rate for ticker ${symbol}`);

  const {
    rows: [priceRow],
  } = await knex.raw(`
    SELECT price FROM prices
    WHERE ticker = '${rateRow.underlying}'
    ORDER BY timestamp DESC
    LIMIT 1;
`);

  if (priceRow !== undefined) {
    rateRow.mktCap = rateRow.tal * priceRow.price;
  }

  delete rateRow.tal;
  res.status(200).json(rateRow);
});
