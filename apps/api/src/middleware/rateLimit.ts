import { getConnInfo } from '@hono/node-server/conninfo';
import { createMiddleware } from 'hono/factory';
import { HttpError } from '../lib/errors.js';

interface Bucket {
  count: number;
  resetAt: number;
}

/** Fixed-window, in-memory, per-IP limiter. Good enough for a single-instance deployment. */
export function rateLimit(limit: number, windowMs: number) {
  const buckets = new Map<string, Bucket>();

  setInterval(() => {
    const now = Date.now();
    for (const [ip, b] of buckets) if (b.resetAt <= now) buckets.delete(ip);
  }, windowMs).unref();

  return createMiddleware(async (c, next) => {
    // Behind Render/Cloudflare the socket address is the proxy, so prefer forwarded headers.
    const forwarded = c.req.header('cf-connecting-ip') ?? c.req.header('x-forwarded-for')?.split(',')[0]?.trim();
    let ip = forwarded;
    if (!ip) {
      try {
        ip = getConnInfo(c).remote.address;
      } catch {
        ip = undefined;
      }
    }
    const key = ip ?? 'unknown';

    const now = Date.now();
    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }
    bucket.count += 1;

    const remaining = Math.max(0, limit - bucket.count);
    c.header('X-RateLimit-Limit', String(limit));
    c.header('X-RateLimit-Remaining', String(remaining));
    if (bucket.count > limit) {
      c.header('Retry-After', String(Math.ceil((bucket.resetAt - now) / 1000)));
      throw new HttpError(429, 'RATE_LIMITED', 'Too many requests, slow down');
    }
    await next();
  });
}
