import knex from "knex";

/**
 * Global is used here to ensure the connection
 * is cached across hot-reloads in development
 *
 * see https://github.com/vercel/next.js/discussions/12229#discussioncomment-83372
 */

// @ts-ignore
let cached = global.pg;

// @ts-ignore
if (!cached) cached = global.pg = {};

export function getKnex() {
  if (!cached.instance) cached.instance = knex({ client: "pg", connection: process.env.DATABASE_URL });
  return cached.instance;
}
