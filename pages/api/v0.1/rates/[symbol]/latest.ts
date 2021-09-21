import { NextApiRequest, NextApiResponse } from 'next';
import invariant from 'tiny-invariant';

import { getKnex } from '@/lib/api/knex';
import withApiHandler from '@/lib/api/withApiHandler';

export default withApiHandler(async (req: NextApiRequest, res: NextApiResponse) => {
  const symbol = req.query.symbol as string;

  invariant(symbol, 'Missing query param(s)');

  const knex = getKnex();
  const { rows } = await knex.raw(`
    SELECT * FROM rates
    WHERE ticker = '${symbol}'
    ORDER BY timestamp DESC
    LIMIT 1;
  `);

  invariant(rows.length === 1, `Unable to select a rate for ticker ${symbol}`);
  res.status(200).json(rows[0]);
});
