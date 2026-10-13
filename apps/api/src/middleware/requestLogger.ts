import { createMiddleware } from 'hono/factory';
import { log } from '../lib/logger.js';

/** One line per request. Logs the path only (never the query string, which may carry tokens). */
export const requestLogger = createMiddleware(async (c, next) => {
  const start = performance.now();
  await next();
  const ms = Math.round(performance.now() - start);
  const path = c.req.path;
  if (path === '/health' || path === '/internal/tick') return; // keep-alive noise
  log.info(`${c.req.method} ${path} ${c.res.status} ${ms}ms`);
});
