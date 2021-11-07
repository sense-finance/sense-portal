import { getKnex } from "./knex";

export async function getSymbolOverview() {
  const knex = getKnex();
  // get a months worth of daily rates data, aggregating the earn values for each day using (hi+lo)/2
  const summaryRows = await knex("rates")
    .select(
      knex.raw(`time_bucket_gapfill('1 days', timestamp) as date`),
      knex.raw(`locf((MIN(earn) + MAX(earn)) / 2) as earn`),
      "ticker",
      "protocol",
      "underlying"
    )
    .where("timestamp", ">", knex.raw(`NOW() - INTERVAL '1 months'`))
    .andWhere("timestamp", "<=", "NOW()")
    .groupBy("date", "ticker", "protocol", "underlying")
    .orderBy("date", "asc");

  // list of the most recent rows for every distinct ticker
  const latestRates = await knex("rates").distinctOn("ticker").orderBy("ticker").orderBy("timestamp", "desc");

  return summaryRows.reduce((acc, row) => {
    if (acc[row.ticker] !== undefined) {
      acc[row.ticker].daily.push([row.date.toString(), row.earn]);
    } else {
      const latestRate = latestRates.find((_row) => _row.ticker === row.ticker);
      acc[row.ticker] = {
        daily: [[row.date.toString(), row.earn]],
        protocol: row.protocol,
        underlying: row.underlying,
        latest: latestRate.earn,
      };
    }

    return acc;
  }, {});
}
