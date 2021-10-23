import { NextApiRequest, NextApiResponse } from "next";
import invariant from "tiny-invariant";
import dayjs from "dayjs";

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

  const knex = getKnex();

  const {
    rows: [{ underlying }],
  } = await knex.raw(`
    SELECT underlying
    FROM rates
    WHERE ticker = '${symbol}'
    LIMIT 1;
`);

  const bucket = resolution === SupportedResolutions.HOURLY ? "1 hours" : "1 days";
  const ratesSeriesPromise = knex.raw(`
      SELECT time_bucket_gapfill('${bucket}', timestamp) as "date",
          locf((MIN(earn) + MAX(earn)) / 2) as earn,
          locf((MIN(tal) + MAX(tal)) / 2) as tal
      FROM rates
      WHERE ticker = '${symbol}' AND earn IS NOT NULL AND timestamp >= '${from}' AND timestamp < '${to}' AND timestamp <= NOW()
      GROUP BY date, ticker
      ORDER BY date ASC;
    `);

  const priceSeriesPromise = knex.raw(`
      SELECT price, timestamp as date
      FROM prices
      WHERE ticker = '${underlying}' AND timestamp >='${from}' AND timestamp < '${to}' AND timestamp <= NOW()
      ORDER BY timestamp ASC;
  `);

  const [{ rows: ratesRows }, { rows: priceRows }] = await Promise.all([
    ratesSeriesPromise,
    priceSeriesPromise,
  ]);

  // Transform TAL (total amount locked) into market cap in $ terms
  const ONE_DAY = 60 * 60 * 24;
  const series: { earn: number; date: string; mktCap?: number }[] = [];

  let priceIndex = 0;
  // double iteration to associate rates with the right prices
  for (let i = 0; i < ratesRows.length; i++) {
    const { earn, tal, date: _rateDate } = ratesRows[i];
    // if we don't have any prices for this underlying, there's nothing to do here but append w.o. Mkt Cap
    if (priceRows.length === 0) {
      series.push({ earn, date: _rateDate });
    } else {
      const rateDate = dayjs(_rateDate);
      // is the rate for this iteration is more than a day before our price index
      if (rateDate.diff(dayjs(priceRows[priceIndex].date), "seconds") + ONE_DAY < 0) {
        // then we don't have prices this far back, so again we append w.o. Mkr Cap
        series.push({ earn, date: _rateDate });
      } else {
        // otherwise, there is a price we can use! let's find it
        let diff = Math.abs(rateDate.diff(dayjs(priceRows[priceIndex].date), "seconds"));
        while (priceIndex + 1 < priceRows.length) {
          const incDiff = Math.abs(rateDate.diff(priceRows[priceIndex + 1].date, "seconds"));
          // if inc diff is smaller than current diff, we're getting closer so keep iterating
          if (incDiff < diff) {
            priceIndex++;
            diff = incDiff;
          } else {
            // if it's bigger, than price index is at the closest price, so break the loop
            break;
          }
        }
        series.push({ earn, date: _rateDate, mktCap: priceRows[priceIndex].price * tal });
      }
    }
  }

  const timeseries: Timeseries = series.map((d) => [
    d.date,
    d.earn,
    d.mktCap === undefined ? null : d.mktCap,
  ]);
  res.status(200).json(timeseries);
});
