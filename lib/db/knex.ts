import knex from "knex";

/**
 * Global is used here to ensure the connection
 * is cached across hot-reloads in development
 *
 * see https://github.com/vercel/next.js/discussions/12229#discussioncomment-83372
 */

// @ts-ignore
let cachedApp = global.pgApp;
// @ts-ignore
let cachedRates = global.pgRates;

// @ts-ignore
if (!cachedApp) cachedApp = global.pgApp = {};
// @ts-ignore
if (!cachedRates) cachedRates = global.pgRates = {};

export function getRatesDb() {
  if (!cachedRates.instance)
    cachedRates.instance = knex({ client: "pg", connection: process.env.RATES_DATABASE_URL });
  return cachedRates.instance;
}

export function getAppDb() {
  if (!cachedApp.instance)
    cachedApp.instance = knex({ client: "pg", connection: process.env.APP_DATABASE_URL });
  return cachedApp.instance;
}
