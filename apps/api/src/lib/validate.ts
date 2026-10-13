import type { Context } from 'hono';
import type { z } from 'zod';
import { HttpError } from './errors.js';

/**
 * Parse and validate a JSON request body. A ZodError is turned into a 400 by the global error handler.
 * With `allowEmpty`, a missing body is treated as `{}` (for endpoints whose body is entirely optional).
 */
export async function parseBody<S extends z.ZodType>(
  c: Context,
  schema: S,
  opts: { allowEmpty?: boolean } = {},
): Promise<z.infer<S>> {
  const text = await c.req.text();
  let json: unknown = {};
  if (text.trim()) {
    try {
      json = JSON.parse(text);
    } catch {
      throw new HttpError(400, 'INVALID_JSON', 'Request body must be valid JSON');
    }
  } else if (!opts.allowEmpty) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Request body is required');
  }
  return schema.parse(json);
}
