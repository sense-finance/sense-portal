import { NextApiRequest, NextApiResponse } from "next";
import invariant from "tiny-invariant";

import { getKnex } from "@/lib/api/knex";
import withApiHandler from "@/lib/api/withApiHandler";

export default withApiHandler(async (req: NextApiRequest, res: NextApiResponse) => {
  const symbol = req.query.symbol as string;

  invariant(symbol, "Missing query param(s)");

  const knex = getKnex();
  const {
    rows: [ratesRow],
  } = await knex.raw(`
    SELECT * FROM rates
    WHERE ticker = '${symbol}'
    ORDER BY timestamp DESC
    LIMIT 1;
  `);

  invariant(!!ratesRow, `Unable to select a rate for ticker ${symbol}`);

  const {
    rows: [pricesRow],
  } = await knex.raw(`
    SELECT price FROM prices
    WHERE ticker = '${ratesRow.underlying}'
    ORDER BY timestamp DESC
    LIMIT 1;
`);

  if (pricesRow !== undefined) {
    ratesRow.mktCap = ratesRow.tal * pricesRow.price;
  }

  delete ratesRow.tal;
  res.status(200).json(ratesRow);
});
