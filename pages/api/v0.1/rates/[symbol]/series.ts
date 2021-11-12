import { NextApiRequest, NextApiResponse } from "next";
import invariant from "tiny-invariant";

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
  const ratesSeriesPromise = knex("rates")
    .select(
      knex.raw(`time_bucket_gapfill('${bucket}', timestamp) as date`),
      knex.raw(`locf((MIN(earn) + MAX(earn)) / 2) as earn`),
      knex.raw(`locf((MIN(tal) + MAX(tal)) / 2) as tal`)
    )
    .where("ticker", "=", symbol)
    .andWhere("timestamp", ">=", from)
    .andWhere("timestamp", "<", to)
    .andWhere("timestamp", "<=", "NOW()")
    .groupBy("date", "ticker")
    .orderBy("date", "asc");

  const priceSeriesPromise = knex("prices")
    .select(
      knex.raw(`time_bucket_gapfill('${bucket}', timestamp) as date`),
      knex.raw("locf(MAX(price)) as price")
    )
    .where("ticker", "=", underlying)
    .andWhere("timestamp", ">=", from)
    .andWhere("timestamp", "<", to)
    .andWhere("timestamp", "<=", "NOW()")
    .groupBy("date")
    .orderBy("date", "asc");

  const [ratesRows, pricesRows] = await Promise.all([ratesSeriesPromise, priceSeriesPromise]);

  // transform TAL (total amount locked) into market cap in $ terms
  const timeseries = ratesRows.map((rate, i) => {
    const { earn, tal, date } = rate;
    const { price, date: priceDate } = pricesRows[i];
    invariant(date.toString() === priceDate.toString(), `dates should align: was ${date} and ${priceDate}`);
    const mktCap = price ? price * tal : null;

    return [date, earn, mktCap];
  });

  const lastItem = timeseries[timeseries.length - 1];
  if (lastItem) {
    const now = dayjs();
    res.setHeader("Cache-Control", `max-age=${now.endOf("hour").diff(now, "seconds")}`);
  }

  res.status(200).json(timeseries);
});
