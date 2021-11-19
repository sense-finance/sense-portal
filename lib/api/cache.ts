import Redis from "ioredis";
import globalLog from "@/lib/logger";

const log = globalLog.getLogger("cache.ts");

// Tries to get values from the Redis cache. Falls back to `call` if the cache
// is empty, or getting from the cache fails.
async function cache(key: string, call: () => Promise<any>, expiry_secs?: number) {
  let cached;
  try {
    const client = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: 5 });
    cached = await client.get(key);
    if (!cached) {
      log.debug(`${key} not found in cache, fetching...`);
      const value = await call();
      client.set(key, JSON.stringify(value));
      if (expiry_secs) client.expire(key, expiry_secs);
      cached = value;
    } else {
      cached = JSON.parse(cached);
    }
  } catch (e) {
    log.debug(`Error fetching ${key} from cache: ${e}, fetching manually...`);
    cached = await call();
  }

  return cached;
}

export default cache;
