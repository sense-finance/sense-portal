import { NextApiRequest, NextApiResponse } from "next";
import invariant from "tiny-invariant";
import dayjs from "dayjs";

import { getRatesDb } from "@/lib/db";
import withApiHandler from "@/lib/api/withApiHandler";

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

  const db = getRatesDb();
  const bucket = resolution === SupportedResolutions.HOURLY ? "1 hours" : "1 days";
  const subqueryPrices = db("prices")
    .select(
      db.raw(`time_bucket_gapfill('${bucket}', timestamp) as date`),
      db.raw("locf(MAX(price)) as price"),
      "ticker"
    )
    .andWhere("prices.timestamp", ">=", from)
    .andWhere("prices.timestamp", "<", to)
    .andWhere("prices.timestamp", "<=", "NOW()")
    .groupBy("date", "ticker");

  const subqueryRates = db("rates")
    .select(
      db.raw(`time_bucket_gapfill('${bucket}', timestamp) as date`),
      db.raw(`locf((MIN(earn) + MAX(earn)) / 2) as earn`),
      db.raw(`locf((MIN(tal) + MAX(tal)) / 2) as tal`),
      "underlying"
    )
    .where("ticker", "=", symbol)
    .andWhere("timestamp", ">=", from)
    .andWhere("timestamp", "<", to)
    .andWhere("timestamp", "<=", "NOW()")
    .groupBy("date", "underlying");

  const ratesSeriesPromise = db
    .with("p", subqueryPrices)
    .with("r", subqueryRates)
    .select(
      db.raw("r.date as date"),
      db.raw("r.earn as earn"),
      db.raw("r.tal as tal"),
      db.raw("p.price as price")
    )
    .from("r")
    .innerJoin("p", function () {
      this.on("p.date", "=", "r.date").andOn("p.ticker", "=", "r.underlying");
    })
    .orderBy("date", "asc");

  const ratesRows = await ratesSeriesPromise;

  // transform TAL (total amount locked) into market cap in $ terms
  const timeseries = ratesRows.map((rate, i) => {
    const { earn, tal, date, price } = rate;
    const mktCap = price ? price * tal : null;
    return [date, earn, mktCap];
  });

  const lastItem = timeseries[timeseries.length - 1];
  if (lastItem) {
    const now = dayjs();
    res.setHeader("Cache-Control", `max-age=${now.endOf("hour").diff(now, "seconds")}`);
  } else {
    res.status(404).json({ error: `Unable to fetch a timeseries for symbol ${symbol}` });
  }

  res.status(200).json(timeseries);
});
