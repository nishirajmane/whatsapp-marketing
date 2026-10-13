import { decrypt } from './crypto.js';
import { one, ok } from './db.js';
import { HttpError } from './errors.js';
import { log } from './logger.js';
import { supabase } from './supabase.js';

export interface ActiveAccount {
  id: string;
  workspaceId: string;
  wabaId: string;
  phoneNumberId: string;
  status: 'connected' | 'error' | 'disconnected';
  accessToken: string;
}

const TTL_MS = 60_000;
const accountCache = new Map<string, { at: number; account: ActiveAccount }>();
const phoneIdCache = new Map<string, { at: number; workspaceId: string }>();

interface AccountDbRow {
  id: string;
  workspace_id: string;
  waba_id: string;
  phone_number_id: string;
  status: ActiveAccount['status'];
  access_token_encrypted: string;
}

const COLUMNS = 'id, workspace_id, waba_id, phone_number_id, status, access_token_encrypted';

function toActive(row: AccountDbRow): ActiveAccount {
  let accessToken: string;
  try {
    accessToken = decrypt(row.access_token_encrypted);
  } catch {
    log.error('Failed to decrypt WhatsApp access token', { workspaceId: row.workspace_id });
    throw new HttpError(500, 'TOKEN_DECRYPT_FAILED', 'Stored WhatsApp credentials are unreadable; reconnect the account');
  }
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    wabaId: row.waba_id,
    phoneNumberId: row.phone_number_id,
    status: row.status,
    accessToken,
  };
}

/** The workspace's WhatsApp account with a decrypted token (60s cache), or null when none exists. */
export async function getAccount(workspaceId: string): Promise<ActiveAccount | null> {
  const hit = accountCache.get(workspaceId);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.account;

  const row = one<AccountDbRow>(
    await supabase.from('whatsapp_accounts').select(COLUMNS).eq('workspace_id', workspaceId).maybeSingle(),
    'getAccount',
  );
  if (!row) {
    accountCache.delete(workspaceId);
    return null;
  }
  const account = toActive(row);
  accountCache.set(workspaceId, { at: Date.now(), account });
  return account;
}

/** Like getAccount but throws a 400 when the workspace has no usable account. */
export async function requireAccount(workspaceId: string): Promise<ActiveAccount> {
  const account = await getAccount(workspaceId);
  if (!account || account.status === 'disconnected') {
    throw new HttpError(400, 'WHATSAPP_NOT_CONNECTED', 'Connect a WhatsApp number first');
  }
  return account;
}

/** Resolve the owning workspace for a Meta `phone_number_id` (webhook routing). */
export async function findWorkspaceIdByPhoneNumberId(phoneNumberId: string): Promise<string | null> {
  const hit = phoneIdCache.get(phoneNumberId);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.workspaceId;

  const row = one<{ workspace_id: string }>(
    await supabase.from('whatsapp_accounts').select('workspace_id').eq('phone_number_id', phoneNumberId).maybeSingle(),
    'findWorkspaceByPhoneNumberId',
  );
  if (!row) return null;
  phoneIdCache.set(phoneNumberId, { at: Date.now(), workspaceId: row.workspace_id });
  return row.workspace_id;
}

export function invalidateAccount(workspaceId: string): void {
  accountCache.delete(workspaceId);
  for (const [phoneId, v] of phoneIdCache) if (v.workspaceId === workspaceId) phoneIdCache.delete(phoneId);
}

/** Flag the account as broken (e.g. expired token) so the UI can prompt a reconnect. */
export async function markAccountError(workspaceId: string, message: string): Promise<void> {
  invalidateAccount(workspaceId);
  const res = await supabase
    .from('whatsapp_accounts')
    .update({ status: 'error', last_error: message.slice(0, 500) })
    .eq('workspace_id', workspaceId);
  try {
    ok(res, 'markAccountError');
  } catch {
    // Already logged by ok(); never let bookkeeping break the caller.
  }
}
