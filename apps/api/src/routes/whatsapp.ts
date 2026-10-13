import { Hono } from 'hono';
import { z } from 'zod';
import { env } from '../env.js';
import { getAccount, invalidateAccount, markAccountError, requireAccount } from '../lib/accounts.js';
import { encrypt } from '../lib/crypto.js';
import { isUniqueViolation, ok, one } from '../lib/db.js';
import { HttpError } from '../lib/errors.js';
import { log } from '../lib/logger.js';
import { getPhoneNumberInfo, MetaError, metaPost } from '../lib/meta.js';
import { supabase } from '../lib/supabase.js';
import { parseBody } from '../lib/validate.js';
import { type AppEnv, requireAdmin } from '../middleware/auth.js';
import { ACCOUNT_PUBLIC_COLUMNS, type WhatsAppAccountRow } from '../types.js';

export const whatsappRoutes = new Hono<AppEnv>();

const idString = z.string().trim().regex(/^\d{5,30}$/, 'must be a numeric Meta id');

const connectSchema = z.object({
  wabaId: idString,
  phoneNumberId: idString,
  accessToken: z.string().trim().min(10).optional(),
});

async function loadPublicAccount(workspaceId: string): Promise<WhatsAppAccountRow | null> {
  return one<WhatsAppAccountRow>(
    await supabase.from('whatsapp_accounts').select(ACCOUNT_PUBLIC_COLUMNS).eq('workspace_id', workspaceId).maybeSingle(),
    'loadAccount',
  );
}

whatsappRoutes.get('/account', async (c) => {
  const account = await loadPublicAccount(c.get('workspaceId'));
  return c.json({
    account,
    webhook: {
      url: `${env.PUBLIC_API_URL}/webhooks/whatsapp`,
      verifyToken: env.META_WHATSAPP_WEBHOOK_VERIFY_TOKEN,
    },
    defaults: {
      phoneNumberId: env.META_WHATSAPP_PHONE_NUMBER_ID ?? null,
      wabaId: env.META_WHATSAPP_WABA_ID ?? null,
      hasEnvToken: Boolean(env.META_WHATSAPP_ACCESS_TOKEN),
    },
  });
});

whatsappRoutes.post('/connect', async (c) => {
  const workspaceId = c.get('workspaceId');
  requireAdmin(c.get('role'));
  const body = await parseBody(c, connectSchema);

  const token = body.accessToken ?? env.META_WHATSAPP_ACCESS_TOKEN;
  if (!token) throw new HttpError(400, 'ACCESS_TOKEN_REQUIRED', 'An access token is required');

  // Validates token + phone number id against the Graph API.
  const info = await getPhoneNumberInfo(token, body.phoneNumberId);

  // Subscribe our app to the WABA's webhooks. Non-fatal: webhook may already be configured at app level.
  try {
    await metaPost(token, `/${body.wabaId}/subscribed_apps`);
  } catch (err) {
    log.warn('subscribed_apps failed', { workspaceId, error: err instanceof Error ? err.message : 'unknown' });
  }

  const res = await supabase
    .from('whatsapp_accounts')
    .upsert(
      {
        workspace_id: workspaceId,
        waba_id: body.wabaId,
        phone_number_id: body.phoneNumberId,
        display_phone_number: info.display_phone_number ?? null,
        verified_name: info.verified_name ?? null,
        quality_rating: info.quality_rating ?? null,
        messaging_limit_tier: info.messaging_limit_tier ?? null,
        name_status: info.name_status ?? null,
        access_token_encrypted: encrypt(token),
        status: 'connected',
        last_error: null,
        connected_at: new Date().toISOString(),
      },
      { onConflict: 'workspace_id' },
    )
    .select(ACCOUNT_PUBLIC_COLUMNS)
    .single();

  if (res.error) {
    if (isUniqueViolation(res.error)) {
      throw new HttpError(409, 'PHONE_IN_USE', 'This phone number is already connected to another workspace');
    }
    log.error('connect upsert failed', { message: res.error.message });
    throw new HttpError(500, 'DB_ERROR', 'Database error');
  }

  invalidateAccount(workspaceId);
  return c.json({ account: res.data as WhatsAppAccountRow });
});

whatsappRoutes.post('/refresh', async (c) => {
  const workspaceId = c.get('workspaceId');
  const account = await requireAccount(workspaceId);

  let info;
  try {
    info = await getPhoneNumberInfo(account.accessToken, account.phoneNumberId);
  } catch (err) {
    if (err instanceof MetaError) await markAccountError(workspaceId, err.message);
    throw err;
  }

  const res = await supabase
    .from('whatsapp_accounts')
    .update({
      display_phone_number: info.display_phone_number ?? null,
      verified_name: info.verified_name ?? null,
      quality_rating: info.quality_rating ?? null,
      messaging_limit_tier: info.messaging_limit_tier ?? null,
      name_status: info.name_status ?? null,
      status: 'connected',
      last_error: null,
    })
    .eq('workspace_id', workspaceId)
    .select(ACCOUNT_PUBLIC_COLUMNS)
    .single();
  const updated = one<WhatsAppAccountRow>(res, 'refreshAccount');
  invalidateAccount(workspaceId);
  return c.json({ account: updated });
});

whatsappRoutes.delete('/account', async (c) => {
  const workspaceId = c.get('workspaceId');
  requireAdmin(c.get('role'));
  const existing = await getAccount(workspaceId);
  if (!existing) return c.json({ ok: true });

  ok(await supabase.from('whatsapp_accounts').delete().eq('workspace_id', workspaceId), 'disconnectAccount');
  invalidateAccount(workspaceId);
  return c.json({ ok: true });
});
