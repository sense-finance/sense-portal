import { NextApiRequest, NextApiResponse } from "next";
import { getKnex } from "../../lib/knex";

export default async (_: NextApiRequest, res: NextApiResponse) => {
  const knex = getKnex();
  const rates = await knex.raw(`
  SELECT time_bucket('1 hours', timestamp) as "date"
    ,RIGHT(ticker, LENGTH(ticker) - position('.' in ticker)) as ticker, 
    (MAX(earn) + MIN(earn)) / 2 as earn
  FROM rates
  GROUP BY date, ticker
  ORDER BY date ASC;
  `);
  res.status(200).json(rates.rows);
};
