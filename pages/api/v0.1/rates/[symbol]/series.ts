import { NextApiRequest, NextApiResponse } from "next";
import invariant from "tiny-invariant";
import dayjs from "dayjs";

import { getKnex } from "@/lib/api/knex";
import withApiHandler from "@/lib/api/withApiHandler";

import Timeseries from "@/types/timeseries";
import { SupportedResolutions } from "@/lib/constants";

export default withApiHandler(async (req: NextApiRequest, res: NextApiResponse) => {
  // from URL path ---
  const symbol = req.query.symbol as string;

  // from query params ---
  // required
  const resolution = req.query.resolution as string;
  const from = req.query.from as string; // ISO date string
  // optional
  const to = req.query.to ? (req.query.to as string) : new Date().toISOString();

  invariant(symbol && from && resolution, "Missing query param(s)");
  invariant(
    resolution === SupportedResolutions.HOURLY || resolution === SupportedResolutions.DAILY,
    "Invalid resolution"
  );

  const knex = getKnex();

  const { underlying } = await knex("rates").select("underlying").where("ticker", symbol).first();

  const bucket = resolution === SupportedResolutions.HOURLY ? "1 hours" : "1 days";
  const series = await knex("rates")
    .select(
      knex.raw(`time_bucket_gapfill('${bucket}', timestamp) as date`),
      knex.raw(`locf((MIN(earn) + MAX(earn)) / 2) as earn`),
      knex.raw(`locf((MIN(tal) + MAX(tal)) / 2) tal`),
      "p.price"
    )
    .leftJoin(
      knex("prices")
        .select(
          knex.raw(`time_bucket_gapfill('${bucket}', timestamp) as date_1`),
          knex.raw(`locf((MIN(price) + MAX(price)) / 2) as price`),
          "ticker"
        )
        .where("ticker", "=", underlying)
        .andWhere("timestamp", ">=", from)
        .andWhere("timestamp", "<", to)
        .andWhere("timestamp", "<=", "NOW()")
        .groupBy("ticker", "date_1", "price")
        .as("p"),
      "p.ticker",
      "rates.underlying"
    )
    .where("rates.ticker", "=", symbol)
    .andWhere("timestamp", ">=", from)
    .andWhere("timestamp", "<", to)
    .andWhere("timestamp", "<=", "NOW()")
    .groupBy("date", "rates.ticker", "p.price", "underlying")
    .orderBy("date", "asc");

  const timeseries: Timeseries = series.map((d) => [d.date, d.earn, d.tal * d.price]);
  res.status(200).json(timeseries);
});
