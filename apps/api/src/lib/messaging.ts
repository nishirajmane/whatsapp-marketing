import type { ActiveAccount } from './accounts.js';
import { isUniqueViolation, one } from './db.js';
import { HttpError } from './errors.js';
import { MetaError, sendMessage } from './meta.js';
import { invalidatePlanUsage } from './plan.js';
import { supabase } from './supabase.js';
import { buildTemplateComponents, type ContactData, type SendComponent, type TemplateComponent, type VariableMapping } from './templateParams.js';
import type { MessageRow } from '../types.js';

export type Outbound =
  | { type: 'text'; text: string }
  | { type: 'template'; name: string; language: string; components: SendComponent[]; renderedBody: string };

export interface MessageTarget {
  workspaceId: string;
  contactId: string;
  phone: string;
}

export interface SendContext {
  sentBy?: string | null;
  campaignId?: string | null;
}

const toMetaPayload = (o: Outbound): Record<string, unknown> =>
  o.type === 'text'
    ? { type: 'text', text: { preview_url: false, body: o.text } }
    : {
        type: 'template',
        template: {
          name: o.name,
          language: { code: o.language },
          ...(o.components.length > 0 ? { components: o.components } : {}),
        },
      };

/** Send via Cloud API only (no persistence). Returns the wamid. */
export function sendToMeta(account: ActiveAccount, phone: string, outbound: Outbound): Promise<string> {
  return sendMessage(account.accessToken, account.phoneNumberId, phone, toMetaPayload(outbound));
}

/** Conversation id for the contact, creating the conversation on first use. */
export async function ensureConversation(workspaceId: string, contactId: string): Promise<string> {
  const find = async () =>
    one<{ id: string }>(
      await supabase.from('conversations').select('id').eq('contact_id', contactId).maybeSingle(),
      'findConversation',
    );

  const existing = await find();
  if (existing) return existing.id;

  const ins = await supabase
    .from('conversations')
    .insert({ workspace_id: workspaceId, contact_id: contactId })
    .select('id')
    .single();
  if (!ins.error) return (ins.data as { id: string }).id;
  if (isUniqueViolation(ins.error)) {
    const raced = await find();
    if (raced) return raced.id;
  }
  throw new HttpError(500, 'DB_ERROR', 'Could not create conversation');
}

export interface PersistOutboundParams extends SendContext {
  target: MessageTarget;
  outbound: Outbound;
  /** 'failed' requires `error`. */
  status: 'sent' | 'delivered' | 'read' | 'failed';
  waMessageId?: string | null;
  error?: { code: string | null; message: string };
}

/** Insert an outbound message row (and its conversation, if needed) so it shows in the inbox. */
export async function persistOutbound(p: PersistOutboundParams): Promise<MessageRow> {
  const { target, outbound } = p;
  invalidatePlanUsage(target.workspaceId);
  const conversationId = await ensureConversation(target.workspaceId, target.contactId);
  const now = new Date().toISOString();

  const isTemplate = outbound.type === 'template';
  const res = await supabase
    .from('messages')
    .insert({
      workspace_id: target.workspaceId,
      conversation_id: conversationId,
      contact_id: target.contactId,
      direction: 'outbound',
      type: outbound.type,
      body: isTemplate ? outbound.renderedBody || null : outbound.text,
      payload: isTemplate
        ? { template: { name: outbound.name, language: outbound.language, components: outbound.components } }
        : {},
      wa_message_id: p.waMessageId ?? null,
      status: p.status,
      error_code: p.error?.code ?? null,
      error_message: p.error?.message ?? null,
      campaign_id: p.campaignId ?? null,
      template_name: isTemplate ? outbound.name : null,
      sent_by: p.sentBy ?? null,
      status_updated_at: now,
    })
    .select('*')
    .single();
  invalidatePlanUsage(target.workspaceId);

  if (res.error) {
    // wamid already stored (e.g. retried persist): return the existing row rather than failing the send.
    if (isUniqueViolation(res.error) && p.waMessageId) {
      const existing = one<MessageRow>(
        await supabase.from('messages').select('*').eq('wa_message_id', p.waMessageId).maybeSingle(),
        'findMessageByWamid',
      );
      if (existing) return existing;
    }
    throw new HttpError(500, 'DB_ERROR', 'Could not store message');
  }
  return res.data as MessageRow;
}

export function describeSendError(err: unknown): { code: string | null; message: string } {
  if (err instanceof MetaError) return { code: err.code !== null ? String(err.code) : null, message: err.message };
  return { code: null, message: err instanceof Error ? err.message : 'Send failed' };
}

/**
 * Send a message and persist it. On success the row is 'sent' with its wamid; on failure a 'failed'
 * row (with Meta's error) is stored and the original error is rethrown.
 */
export async function sendAndPersist(
  account: ActiveAccount,
  target: MessageTarget,
  outbound: Outbound,
  ctx: SendContext = {},
): Promise<MessageRow> {
  let waMessageId: string;
  try {
    waMessageId = await sendToMeta(account, target.phone, outbound);
  } catch (err) {
    try {
      await persistOutbound({ ...ctx, target, outbound, status: 'failed', error: describeSendError(err) });
    } catch {
      // Persisting the failure is best effort; surface the original send error.
    }
    throw err;
  }
  return persistOutbound({ ...ctx, target, outbound, status: 'sent', waMessageId });
}

export interface TemplateSource {
  name: string;
  language: string;
  parameter_format: 'POSITIONAL' | 'NAMED';
  components: TemplateComponent[];
}

/** Build the template payload for one contact (throws TemplateParamError on a bad mapping). */
export function buildTemplateOutbound(
  template: TemplateSource,
  mapping: VariableMapping | null | undefined,
  contact: ContactData,
): Outbound {
  const built = buildTemplateComponents({
    components: template.components,
    parameterFormat: template.parameter_format,
    mapping,
    contact,
  });
  return {
    type: 'template',
    name: template.name,
    language: template.language,
    components: built.components,
    renderedBody: built.renderedBody,
  };
}

const WINDOW_MS = 24 * 60 * 60 * 1000;

/** WhatsApp customer-service window: free-form messages allowed within 24h of the last inbound message. */
export function isWindowOpen(lastInboundAt: string | null | undefined): boolean {
  if (!lastInboundAt) return false;
  return Date.now() - new Date(lastInboundAt).getTime() < WINDOW_MS;
}
