import { getKnex } from './knex';

export async function getSymbolOverview() {
  const knex = getKnex();
  const { rows } = await knex.raw(`
      SELECT date, ticker, locf(earn) as earn, protocol, underlying FROM 
        (SELECT time_bucket_gapfill('1 days', timestamp) as "date",
        ticker,
        locf(MIN(earn)) as earn,
        protocol,
        underlying
      FROM rates
      WHERE timestamp > NOW() - INTERVAL '1 months' AND timestamp < NOW()
      GROUP BY date, ticker, protocol, underlying
      ORDER BY date ASC) t1
      WHERE earn IS NOT NULL;
    `);

  return rows.reduce((acc, row) => {
    if (acc[row.ticker] !== undefined) {
      acc[row.ticker].daily.push([row.date.toString(), row.earn]);
    } else {
      acc[row.ticker] = {
        daily: [[row.date.toString(), row.earn]],
        protocol: row.protocol,
        underlying: row.underlying,
      };
    }

    return acc;
  }, {});
}
