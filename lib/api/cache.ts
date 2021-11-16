import Redis from "ioredis";

// Tries to get values from the Redis cache. Falls back to `call` if the cache
// is empty, or getting from the cache fails.
async function cache(key: string, call: () => Promise<string>, expiry_secs?: number) {
  let cached;
  try {
    const client = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: 5 });
    cached = await client.get(key);
    if (!cached) {
      console.log(`${key} not found in cache, fetching...`);
      // TODO: parameterized page size and sort
      const newOverview = await call();
      client.set(key, JSON.stringify(newOverview));
      if (expiry_secs) client.expire(key, expiry_secs);
      cached = newOverview;
    } else {
      cached = JSON.parse(cached);
    }
  } catch (e) {
    console.log(`Error fetching ${key} from cache: ${e}, fetching manually...`);
    cached = await call();
  }

  return cached;
}

export default cache;
