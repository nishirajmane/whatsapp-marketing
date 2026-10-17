import { readFileSync } from 'node:fs';
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { env } from './env.js';
import { onError, onNotFound } from './lib/errors.js';
import { log } from './lib/logger.js';
import { type AppEnv, requireAuth } from './middleware/auth.js';
import { rateLimit } from './middleware/rateLimit.js';
import { requestLogger } from './middleware/requestLogger.js';
import { automationRoutes } from './routes/automations.js';
import { campaignRoutes } from './routes/campaigns.js';
import { mediaRoutes } from './routes/media.js';
import { messageRoutes } from './routes/messages.js';
import { pacingRoutes } from './routes/pacing.js';
import { planRoutes } from './routes/plan.js';
import { templateRoutes } from './routes/templates.js';
import { whatsappRoutes } from './routes/whatsapp.js';
import { whatsappWebhook } from './webhooks/whatsapp.js';
import { worker } from './worker.js';

function readVersion(): string {
  const commit = process.env.RENDER_GIT_COMMIT?.slice(0, 7);
  try {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version?: string };
    return commit ? `${pkg.version ?? '0.0.0'}+${commit}` : (pkg.version ?? '0.0.0');
  } catch {
    return commit ?? '0.0.0';
  }
}
const VERSION = readVersion();

const app = new Hono();

app.use('*', secureHeaders());
app.use('*', requestLogger);
app.use(
  '*',
  cors({
    origin: (origin) => (env.webOrigins.includes(origin) ? origin : null),
    allowHeaders: ['Authorization', 'Content-Type', 'x-workspace-id'],
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    maxAge: 600,
  }),
);

app.onError(onError);
app.notFound(onNotFound);

// ───────────────────────── public ─────────────────────────

app.get('/health', (c) =>
  c.json({ ok: true, version: VERSION, time: new Date().toISOString(), worker: { lastTickAt: worker.lastTickAt } }),
);

// Pinged by Supabase pg_cron every 5 min: keeps the free instance awake and wakes the worker.
app.all('/internal/tick', (c) => {
  worker.kick();
  return c.json({ ok: true });
});

app.route('/webhooks/whatsapp', whatsappWebhook);

// ───────────────────────── authenticated API ─────────────────────────

const api = new Hono<AppEnv>();
api.use('*', rateLimit(300, 60_000));
api.use('*', requireAuth);
api.route('/whatsapp', whatsappRoutes);
api.route('/templates', templateRoutes);
api.route('/messages', messageRoutes);
api.route('/campaigns', campaignRoutes);
api.route('/automations', automationRoutes);
api.route('/media', mediaRoutes);
api.route('/plan', planRoutes);
api.route('/pacing', pacingRoutes);
app.route('/api', api);

// ───────────────────────── boot & shutdown ─────────────────────────

const server = serve({ fetch: app.fetch, port: env.PORT, hostname: '0.0.0.0' }, (info) => {
  log.info(`Nudge API ${VERSION} listening on ${info.address}:${info.port} (${env.NODE_ENV})`);
});
worker.start();

let shuttingDown = false;
async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  log.info(`${signal} received, shutting down`);
  const force = setTimeout(() => process.exit(1), 20_000);
  force.unref();
  await worker.stop(15_000);
  server.close(() => process.exit(0));
  (server as { closeIdleConnections?: () => void }).closeIdleConnections?.();
}
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('unhandledRejection', (reason) => {
  log.error('unhandledRejection', { reason: reason instanceof Error ? reason.message : String(reason) });
});
process.on('uncaughtException', (err) => {
  log.error('uncaughtException', { message: err.message, stack: err.stack });
});
