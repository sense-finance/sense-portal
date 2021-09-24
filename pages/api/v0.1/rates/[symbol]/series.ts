import { NextApiRequest, NextApiResponse } from "next";
import invariant from "tiny-invariant";

import { getKnex } from "@/lib/api/knex";
import withApiHandler from "@/lib/api/withApiHandler";

import Timeseries from "@/types/timeseries";
import { SupportedResolutions } from "@/lib/constants";

export default withApiHandler(async (req: NextApiRequest, res: NextApiResponse) => {
  // From URL path ---
  const symbol = req.query.symbol as string;

  // From query params ---
  // Required
  const resolution = req.query.resolution as string;
  const from = req.query.from as string; // ISO date string
  // Optional
  const to = req.query.to ? (req.query.to as string) : new Date().toISOString();

  invariant(symbol && from && resolution, "Missing query param(s)");
  invariant(
    resolution === SupportedResolutions.HOURLY || resolution === SupportedResolutions.DAILY,
    "Invalid resolution"
  );

  const bucket = resolution === SupportedResolutions.HOURLY ? "1 hours" : "1 days";
  const knex = getKnex();
  const { rows } = await knex.raw(`
    SELECT time_bucket_gapfill('${bucket}', timestamp) as "date",
        ticker,
        locf((MIN(earn) + MAX(earn)) / 2) as earn,
        locf((MIN(tal) + MAX(tal)) / 2) as tal
    FROM rates
    WHERE ticker = '${symbol}' AND earn IS NOT NULL AND timestamp >= '${from}' AND timestamp < '${to}' AND timestamp <= NOW()
    GROUP BY date, ticker
    ORDER BY date ASC;
  `);

  const timeseries: Timeseries = rows.map((d) => [d.date, d.earn, d.tal]);
  res.status(200).json(timeseries);
});
