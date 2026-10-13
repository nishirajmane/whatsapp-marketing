import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { ZodError } from 'zod';
import { log } from './logger.js';
import { MetaError } from './meta.js';

export class HttpError extends Error {
  constructor(
    public readonly status: ContentfulStatusCode,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export const notFound = (what: string) => new HttpError(404, 'NOT_FOUND', `${what} not found`);

function body(code: string, message: string) {
  return { error: { code, message } };
}

export function onError(err: Error, c: Context): Response {
  if (err instanceof HttpError) return c.json(body(err.code, err.message), err.status);

  if (err instanceof MetaError) {
    log.warn('Meta API error', { path: c.req.path, code: err.code, status: err.httpStatus });
    return c.json(body(`META_${err.code ?? 'UNKNOWN'}`, err.message), 502);
  }

  if (err instanceof ZodError) {
    const message = err.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join('; ');
    return c.json(body('VALIDATION_ERROR', message), 400);
  }

  if (err instanceof HTTPException) {
    return c.json(body('HTTP_ERROR', err.message || 'Request failed'), err.status as ContentfulStatusCode);
  }

  log.error('Unhandled error', { path: c.req.path, method: c.req.method, message: err.message, stack: err.stack });
  return c.json(body('INTERNAL_ERROR', 'Internal server error'), 500);
}

export function onNotFound(c: Context): Response {
  return c.json(body('NOT_FOUND', 'Route not found'), 404);
}
