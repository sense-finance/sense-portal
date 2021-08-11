import { NextApiRequest, NextApiResponse } from "next";
import invariant from "tiny-invariant";

import { getKnex } from "../../../lib/knex";
import withApiHandler from "../../../lib/api/withApiHandler";

export default withApiHandler(async (req: NextApiRequest, res: NextApiResponse) => {
  const asset: string = req.query.asset as string;
  let network: string = req.query.network as string;
  invariant(asset && network, "Missing query param(s)");

  network = network === "eth-mainnet" ? "ETH" : network;

  const ticker = `${network}.${asset}`;
  console.log(ticker, "ticker");

  const knex = getKnex();
  const { rows } = await knex.raw(`
  SELECT * FROM rates
  WHERE ticker = '${ticker}'
  ORDER BY timestamp DESC
  LIMIT 1;
  `);

  invariant(rows.length === 1, `Unable to select a rate for ticker ${ticker}`);

  res.status(200).json(rows[0]);
});
