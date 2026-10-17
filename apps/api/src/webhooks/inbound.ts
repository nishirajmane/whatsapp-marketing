import { getAccount } from '../lib/accounts.js';
import { isUniqueViolation, one, ok } from '../lib/db.js';
import { errText, log } from '../lib/logger.js';
import { ensureConversation, sendAndPersist } from '../lib/messaging.js';
import { supabase } from '../lib/supabase.js';
import { CONTACT_COLUMNS, type ContactRow, type WorkspaceRow } from '../types.js';
import { runAutomations } from './automations.js';
import { extractContent, type InboundMessage, isKeywordType, normalizeKeyword } from './messageContent.js';

async function upsertContact(workspaceId: string, phone: string, profileName: string | null): Promise<ContactRow> {
  const find = async () =>
    one<ContactRow>(
      await supabase.from('contacts').select(CONTACT_COLUMNS).eq('workspace_id', workspaceId).eq('phone', phone).maybeSingle(),
      'findContactByPhone',
    );

  const existing = await find();
  if (existing) {
    if (!existing.name && profileName) {
      await supabase.from('contacts').update({ name: profileName }).eq('id', existing.id);
      return { ...existing, name: profileName };
    }
    return existing;
  }

  const ins = await supabase
    .from('contacts')
    .insert({ workspace_id: workspaceId, phone, name: profileName, source: 'inbound', opt_in_status: 'pending' })
    .select(CONTACT_COLUMNS)
    .single();
  if (!ins.error) return ins.data as ContactRow;
  if (isUniqueViolation(ins.error)) {
    const raced = await find();
    if (raced) return raced;
  }
  throw new Error(`could not create contact: ${ins.error.message}`);
}

async function hasInboundBefore(contactId: string): Promise<boolean> {
  const res = await supabase
    .from('messages')
    .select('id', { count: 'exact', head: true })
    .eq('contact_id', contactId)
    .eq('direction', 'inbound');
  ok(res, 'countInbound');
  return (res.count ?? 0) > 0;
}

async function replyText(workspaceId: string, contact: ContactRow, text: string | null): Promise<void> {
  const body = text?.trim();
  if (!body) return;
  const account = await getAccount(workspaceId);
  if (!account) return;
  try {
    await sendAndPersist(account, { workspaceId, contactId: contact.id, phone: contact.phone }, { type: 'text', text: body }, { sentBy: null });
  } catch (err) {
    log.warn('opt keyword reply failed', { workspaceId, message: errText(err) });
  }
}

/** Handle one inbound message: contact/conversation/message bookkeeping, opt keywords, automations. */
export async function handleInboundMessage(
  workspaceId: string,
  msg: InboundMessage,
  profileName: string | null,
): Promise<void> {
  const phone = String(msg.from ?? '').replace(/\D/g, '');
  if (!/^[0-9]{7,15}$/.test(phone) || !msg.id) {
    log.warn('ignoring inbound message with invalid sender', { workspaceId });
    return;
  }

  const contact = await upsertContact(workspaceId, phone, profileName);
  const isFirstInbound = !(await hasInboundBefore(contact.id));
  const conversationId = await ensureConversation(workspaceId, contact.id);
  const { type, body } = extractContent(msg);
  const seconds = Number(msg.timestamp);
  const createdAt = new Date(Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : Date.now()).toISOString();

  const ins = await supabase.from('messages').insert({
    workspace_id: workspaceId,
    conversation_id: conversationId,
    contact_id: contact.id,
    direction: 'inbound',
    type,
    body,
    payload: msg,
    wa_message_id: msg.id,
    status: 'received',
    created_at: createdAt,
  });
  if (ins.error) {
    if (isUniqueViolation(ins.error)) return; // Meta retry: already processed, don't fire automations twice
    throw new Error(`could not store inbound message: ${ins.error.message}`);
  }

  const text = isKeywordType(type) ? body : null;

  if (text) {
    const workspace = one<WorkspaceRow>(
      await supabase
        .from('workspaces')
        .select('id, opt_out_keywords, opt_in_keywords, opt_out_reply, opt_in_reply')
        .eq('id', workspaceId)
        .maybeSingle(),
      'loadWorkspaceSettings',
    );

    if (workspace) {
      const normalized = normalizeKeyword(text);
      const optOut = workspace.opt_out_keywords.some((k) => normalizeKeyword(k) === normalized);
      const optIn = !optOut && workspace.opt_in_keywords.some((k) => normalizeKeyword(k) === normalized);

      if (optOut || optIn) {
        const now = new Date().toISOString();
        ok(
          await supabase
            .from('contacts')
            .update(optOut ? { opt_in_status: 'opted_out', opted_out_at: now } : { opt_in_status: 'opted_in', opted_in_at: now })
            .eq('id', contact.id),
          'updateOptStatus',
        );
        if (optOut) {
          const cancelled = await supabase.rpc('cancel_automation_runs', { p_contact: contact.id });
          if (cancelled.error) log.warn('cancel automation runs failed', { workspaceId, message: cancelled.error.message });
        }
        await replyText(workspaceId, contact, optOut ? workspace.opt_out_reply : workspace.opt_in_reply);
        return;
      }
    }
  }

  // Reactions never trigger replies.
  if (type === 'reaction') return;

  const account = await getAccount(workspaceId);
  if (!account) return;
  await runAutomations({ workspaceId, account, contact, isFirstInbound, text });
}
