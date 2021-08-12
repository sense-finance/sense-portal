import { NextApiRequest, NextApiResponse } from 'next';
import invariant from 'tiny-invariant';

import { getKnex } from '../../../lib/knex';
import withApiHandler from '../../../lib/api/withApiHandler';

export default withApiHandler(async (req: NextApiRequest, res: NextApiResponse) => {
  const asset: string = req.query.asset as string;
  let network: string = req.query.network as string;
  invariant(asset && network, 'Missing query param(s)');

  network = network === 'eth-mainnet' ? 'ETH' : network;

  const ticker = `${network}.${asset}`;

  const knex = getKnex();
  const { rows } = await knex.raw(`
  SELECT time_bucket('1 hours', timestamp) as "date"
    ,RIGHT(ticker, LENGTH(ticker) - position('.' in ticker)) as ticker, 
    (MAX(earn) + MIN(earn)) / 2 as earn
  FROM rates
  WHERE ticker = '${ticker}'
  GROUP BY date, ticker
  ORDER BY date ASC;
  `);

  res.status(200).json(rows);
});
