import NodeCache from "node-cache";

// 15-minute TTL, check for expired keys every 2 minutes
export const cache = new NodeCache({ stdTTL: 900, checkperiod: 120 });

export function cached(keyFn, fetcher) {
  return async (req, res, next) => {
    try {
      const key = typeof keyFn === "function" ? keyFn(req) : keyFn;
      const hit = cache.get(key);
      if (hit) return res.json(hit);

      const data = await fetcher(req);
      cache.set(key, data);
      res.json(data);
    } catch (err) {
      next(err);
    }
  };
}
