import { NextApiRequest, NextApiResponse } from 'next';
import { getKnex } from '../../lib/knex';

export default async (_: NextApiRequest, res: NextApiResponse) => {
  const knex = getKnex();
  const { rows } = await knex.raw(`
    SELECT DISTINCT RIGHT(ticker, LENGTH(ticker) - position('.' in ticker)) as ticker
    FROM rates
    WHERE timestamp = (SELECT MAX(timestamp) FROM rates);
  `);
  res.status(200).json(rows.map((row) => row.ticker));
};
