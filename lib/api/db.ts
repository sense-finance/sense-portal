import { getKnex } from "./knex";

interface Rate {
  daily: [string, number][];
  protocol: string;
  underlying: string;
  latest: number;
}

interface RatesResult {
  [ticker: string]: Rate;
}

export async function getSymbolOverview(): Promise<RatesResult> {
  const knex = getKnex();
  // get a months worth of daily rates data, aggregating the earn values for each day using (hi+lo)/2
  const summaryPromise = knex("rates")
    .select(
      knex.raw(`time_bucket_gapfill('1 days', timestamp) as date`),
      knex.raw(`locf((MIN(earn) + MAX(earn)) / 2) as earn`),
      "ticker"
    )
    .where("timestamp", ">", knex.raw(`NOW() - INTERVAL '1 months'`))
    .andWhere("timestamp", "<=", "NOW()")
    .groupBy("date", "ticker")
    .orderBy("date", "asc");

  const latestRatesPromise = knex
    .with(
      "max_t",
      knex("rates").select("ticker", knex.raw("MAX(timestamp) as max_timestamp")).groupBy("ticker")
    )
    .select("rates.ticker", "protocol", "underlying", knex.raw("MAX(earn) as earn"))
    .from("rates")
    .innerJoin("max_t", function () {
      this.on("timestamp", "=", "max_timestamp").andOn("max_t.ticker", "=", "rates.ticker");
    })
    .groupBy("rates.ticker", "protocol", "underlying");

  const [summaryRows, latestRates] = await Promise.all([summaryPromise, latestRatesPromise]);

  const ratesResult: RatesResult = {};
  for (const row of latestRates) {
    ratesResult[row.ticker] = {
      daily: [],
      protocol: row.protocol,
      underlying: row.underlying,
      latest: row.earn,
    };
  }

  for (const row of summaryRows) {
    ratesResult[row.ticker].daily.push([row.date.toString(), row.earn]);
  }

  return ratesResult;
}
