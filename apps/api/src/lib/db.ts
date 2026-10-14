import { HttpError } from './errors.js';
import { log } from './logger.js';

interface DbResult {
  data: unknown;
  error: { message: string; code?: string } | null;
}

/** Postgres unique-violation. */
export const isUniqueViolation = (error: { code?: string } | null): boolean => error?.code === '23505';

const lastLogged = new Map<string, number>();

function fail(error: { message: string; code?: string }, context: string): never {
  // De-duplicate repeats (e.g. the worker retrying every few seconds during an outage).
  const key = `${context}:${error.code ?? ''}:${error.message}`;
  const now = Date.now();
  if (now - (lastLogged.get(key) ?? 0) > 30_000) {
    lastLogged.set(key, now);
    log.error('Database error', { context, code: error.code, message: error.message });
  }
  if (error.message.startsWith('PLAN_LIMIT_CONTACTS')) {
    throw new HttpError(402, 'PLAN_LIMIT_CONTACTS', error.message.replace(/^PLAN_LIMIT_CONTACTS:\s*/, ''));
  }
  throw new HttpError(500, 'DB_ERROR', 'Database error');
}

/** Unwrap a list result. */
export function rows<T>(res: DbResult, context = 'query'): T[] {
  if (res.error) fail(res.error, context);
  return (res.data as T[] | null) ?? [];
}

/** Unwrap a maybeSingle()/single() result (null when no row). */
export function one<T>(res: DbResult, context = 'query'): T | null {
  if (res.error) fail(res.error, context);
  return (res.data as T | null) ?? null;
}

/** Throw on error, ignore data. */
export function ok(res: DbResult, context = 'query'): void {
  if (res.error) fail(res.error, context);
}
