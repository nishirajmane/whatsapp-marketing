import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { z } from 'zod';

// Load apps/api/.env (works from both src/ and dist/). Real env vars always win.
config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });

const optional = z
  .string()
  .optional()
  .transform((v) => v?.trim() || undefined);

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(10000),
  PUBLIC_API_URL: z
    .string()
    .url()
    .default('http://localhost:10000')
    .transform((v) => v.replace(/\/+$/, '')),
  WEB_ORIGIN: z.string().min(1),
  SUPABASE_URL: z.string().url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  ENCRYPTION_KEY: z.string().min(32, 'must be at least 32 characters (64 hex chars or any random secret)'),
  META_WHATSAPP_API_VERSION: z
    .string()
    .regex(/^v\d+\.\d+$/, 'must look like v25.0')
    .default('v25.0'),
  META_WHATSAPP_APP_SECRET: z.string().min(1),
  META_WHATSAPP_WEBHOOK_VERIFY_TOKEN: z.string().min(1),
  META_WHATSAPP_ACCESS_TOKEN: optional,
  META_WHATSAPP_PHONE_NUMBER_ID: optional,
  META_WHATSAPP_WABA_ID: optional,
  /** Meta App ID; required only for media uploads (template header handles). */
  META_WHATSAPP_APP_ID: optional,
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  // Only key names and messages are printed, never values.
  const problems = parsed.error.issues.map((i) => `  - ${i.path.join('.') || '(root)'}: ${i.message}`);
  console.error(`Invalid environment configuration:\n${problems.join('\n')}`);
  process.exit(1);
}

const raw = parsed.data;

const origins = raw.WEB_ORIGIN.split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);
if (raw.NODE_ENV !== 'production') origins.push('http://localhost:5173');

export const env = {
  ...raw,
  isProduction: raw.NODE_ENV === 'production',
  webOrigins: [...new Set(origins)],
};
