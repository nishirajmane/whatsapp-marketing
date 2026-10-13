import { findWorkspaceIdByPhoneNumberId } from '../lib/accounts.js';
import { ok, rows } from '../lib/db.js';
import { errText, log } from '../lib/logger.js';
import { supabase } from '../lib/supabase.js';
import { handleInboundMessage } from './inbound.js';
import type { InboundMessage } from './messageContent.js';

// ───────────────────────── payload shapes (subset we use) ─────────────────────────

interface StatusError {
  code?: number | string;
  title?: string;
  message?: string;
  error_data?: { details?: string };
}

interface StatusUpdate {
  id: string;
  status: string;
  timestamp?: string;
  errors?: StatusError[];
}

interface ChangeValue {
  metadata?: { phone_number_id?: string; display_phone_number?: string };
  contacts?: Array<{ wa_id?: string; profile?: { name?: string } }>;
  messages?: InboundMessage[];
  statuses?: StatusUpdate[];
  // message_template_status_update / message_template_quality_update
  event?: string;
  message_template_id?: number | string;
  reason?: string;
  new_quality_score?: string;
  // phone_number_quality_update
  display_phone_number?: string;
  current_limit?: string;
  quality_rating?: string;
}

export interface WebhookPayload {
  object?: string;
  entry?: Array<{ id?: string; changes?: Array<{ field?: string; value?: ChangeValue }> }>;
}

// ───────────────────────── dispatch ─────────────────────────

/**
 * Process a verified webhook payload. Returns the workspace id it belongs to (when known).
 * Throws if any change failed so the caller can record the error; other changes are still attempted.
 */
export async function processWebhookPayload(payload: WebhookPayload): Promise<string | null> {
  let workspaceId: string | null = null;
  const failures: string[] = [];

  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value;
      if (!value) continue;
      try {
        switch (change.field) {
          case 'messages': {
            const ws = await handleMessagesChange(value);
            workspaceId ??= ws;
            break;
          }
          case 'message_template_status_update':
            await handleTemplateStatus(value);
            break;
          case 'message_template_quality_update':
            await handleTemplateQuality(value);
            break;
          case 'phone_number_quality_update':
            await handlePhoneNumberQuality(entry.id, value);
            break;
          default:
            break; // subscribed-but-unhandled field
        }
      } catch (err) {
        failures.push(`${change.field}: ${errText(err)}`);
        log.error('webhook change failed', { field: change.field, message: errText(err) });
      }
    }
  }

  if (failures.length > 0) throw new WebhookProcessingError(failures.join(' | '), workspaceId);
  return workspaceId;
}

export class WebhookProcessingError extends Error {
  constructor(
    message: string,
    public readonly workspaceId: string | null,
  ) {
    super(message);
  }
}

// ───────────────────────── messages field ─────────────────────────

async function handleMessagesChange(value: ChangeValue): Promise<string | null> {
  const phoneNumberId = value.metadata?.phone_number_id;
  if (!phoneNumberId) return null;

  const workspaceId = await findWorkspaceIdByPhoneNumberId(phoneNumberId);
  if (!workspaceId) {
    log.warn('webhook for unknown phone_number_id; ignoring', { phoneNumberId });
    return null;
  }

  const names = new Map<string, string>();
  for (const c of value.contacts ?? []) {
    if (c.wa_id && c.profile?.name) names.set(c.wa_id, c.profile.name);
  }

  for (const msg of value.messages ?? []) {
    try {
      await handleInboundMessage(workspaceId, msg, names.get(msg.from) ?? null);
    } catch (err) {
      // One bad message must not block the rest of the batch.
      log.error('inbound message failed', { workspaceId, message: errText(err) });
      throw err;
    }
  }

  for (const status of value.statuses ?? []) await applyStatus(status);
  return workspaceId;
}

async function applyStatus(s: StatusUpdate): Promise<void> {
  if (!s.id || !s.status) return;
  const seconds = Number(s.timestamp);
  const ts = new Date(Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : Date.now()).toISOString();
  const error = s.errors?.[0];
  const message = error
    ? [error.message ?? error.title, error.error_data?.details].filter(Boolean).join(' - ') || null
    : null;

  ok(
    await supabase.rpc('apply_message_status', {
      p_wa_message_id: s.id,
      p_status: s.status,
      p_ts: ts,
      p_error_code: error?.code !== undefined ? String(error.code) : null,
      p_error_message: message,
    }),
    'applyMessageStatus',
  );
}

// ───────────────────────── template / account events ─────────────────────────

async function handleTemplateStatus(value: ChangeValue): Promise<void> {
  if (value.message_template_id === undefined || !value.event) return;
  ok(
    await supabase
      .from('templates')
      .update({
        status: value.event,
        rejected_reason: value.reason && value.reason !== 'NONE' ? value.reason : null,
      })
      .eq('meta_template_id', String(value.message_template_id)),
    'templateStatusUpdate',
  );
}

async function handleTemplateQuality(value: ChangeValue): Promise<void> {
  if (value.message_template_id === undefined || !value.new_quality_score) return;
  ok(
    await supabase
      .from('templates')
      .update({ quality_score: value.new_quality_score })
      .eq('meta_template_id', String(value.message_template_id)),
    'templateQualityUpdate',
  );
}

const digits = (s: string | null | undefined) => (s ?? '').replace(/\D/g, '');

async function handlePhoneNumberQuality(wabaId: string | undefined, value: ChangeValue): Promise<void> {
  const patch: Record<string, string> = {};
  if (value.current_limit) patch.messaging_limit_tier = value.current_limit;
  if (value.quality_rating) patch.quality_rating = value.quality_rating;
  if (!wabaId || Object.keys(patch).length === 0) return;

  const accounts = rows<{ id: string; display_phone_number: string | null }>(
    await supabase.from('whatsapp_accounts').select('id, display_phone_number').eq('waba_id', wabaId),
    'findAccountsByWaba',
  );
  const wanted = digits(value.display_phone_number);
  const match = accounts.filter((a) => !wanted || digits(a.display_phone_number) === wanted);
  for (const a of match) {
    ok(await supabase.from('whatsapp_accounts').update(patch).eq('id', a.id), 'phoneQualityUpdate');
  }
}
