import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { env } from '../env.js';
import { safeEqual, verifyMetaSignature } from '../lib/crypto.js';
import { errText, log } from '../lib/logger.js';
import { supabase } from '../lib/supabase.js';
import { processWebhookPayload, type WebhookPayload, WebhookProcessingError } from './process.js';

export const whatsappWebhook = new Hono();

// Meta verification handshake.
whatsappWebhook.get('/', (c) => {
  const mode = c.req.query('hub.mode');
  const token = c.req.query('hub.verify_token');
  const challenge = c.req.query('hub.challenge');

  if (mode === 'subscribe' && token && challenge && safeEqual(token, env.META_WHATSAPP_WEBHOOK_VERIFY_TOKEN)) {
    return c.text(challenge, 200, { 'Content-Type': 'text/plain; charset=utf-8' });
  }
  return c.text('Forbidden', 403);
});

whatsappWebhook.post('/', bodyLimit({ maxSize: 2 * 1024 * 1024, onError: (c) => c.text('Payload too large', 413) }), async (c) => {
  // The signature covers the exact bytes Meta sent, so read the raw text before parsing.
  const raw = await c.req.text();
  if (!verifyMetaSignature(raw, c.req.header('x-hub-signature-256'))) {
    log.warn('webhook rejected: bad signature');
    return c.text('Invalid signature', 401);
  }

  let payload: WebhookPayload;
  try {
    payload = JSON.parse(raw) as WebhookPayload;
  } catch {
    return c.text('Invalid JSON', 400);
  }

  // Acknowledge immediately; do the work in the background.
  void ingest(payload);
  return c.text('OK', 200);
});

/** Persist the raw event for auditing/replay, process it, then record the outcome. */
async function ingest(payload: WebhookPayload): Promise<void> {
  let eventId: number | null = null;
  try {
    const ins = await supabase.from('webhook_events').insert({ payload }).select('id').single();
    if (ins.error) log.warn('could not store webhook event', { message: ins.error.message });
    else eventId = (ins.data as { id: number }).id;
  } catch (err) {
    log.warn('could not store webhook event', { message: errText(err) });
  }

  let workspaceId: string | null = null;
  let error: string | null = null;
  try {
    workspaceId = await processWebhookPayload(payload);
  } catch (err) {
    error = errText(err).slice(0, 1000);
    if (err instanceof WebhookProcessingError) workspaceId = err.workspaceId;
  }

  if (eventId === null) return;
  try {
    const res = await supabase
      .from('webhook_events')
      .update({ processed: error === null, error, ...(workspaceId ? { workspace_id: workspaceId } : {}) })
      .eq('id', eventId);
    if (res.error) log.warn('could not update webhook event', { message: res.error.message });
  } catch (err) {
    log.warn('could not update webhook event', { message: errText(err) });
  }
}
