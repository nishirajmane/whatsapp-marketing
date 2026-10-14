import { Hono } from 'hono';
import { z } from 'zod';
import { requireAccount } from '../lib/accounts.js';
import { ok, one } from '../lib/db.js';
import { HttpError, notFound } from '../lib/errors.js';
import { assertCanSend, getPlanUsage, remainingMessages } from '../lib/plan.js';
import { buildTemplateOutbound, sendAndPersist, sendToMeta, type TemplateSource } from '../lib/messaging.js';
import { supabase } from '../lib/supabase.js';
import { SAMPLE_CONTACT, TemplateParamError } from '../lib/templateParams.js';
import { parseBody } from '../lib/validate.js';
import type { AppEnv } from '../middleware/auth.js';
import { CONTACT_COLUMNS, type CampaignRow, type ContactRow, type TemplateRow, type TemplateSnapshot } from '../types.js';
import { worker } from '../worker.js';

export const campaignRoutes = new Hono<AppEnv>();

const idSchema = z.string().uuid();

async function loadCampaign(workspaceId: string, rawId: string): Promise<CampaignRow> {
  const id = idSchema.safeParse(rawId);
  if (!id.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid campaign id');
  const campaign = one<CampaignRow>(
    await supabase.from('campaigns').select('*').eq('id', id.data).eq('workspace_id', workspaceId).maybeSingle(),
    'findCampaign',
  );
  if (!campaign) throw notFound('Campaign');
  return campaign;
}

async function loadTemplate(workspaceId: string, templateId: string | null): Promise<TemplateRow | null> {
  if (!templateId) return null;
  return one<TemplateRow>(
    await supabase.from('templates').select('*').eq('id', templateId).eq('workspace_id', workspaceId).maybeSingle(),
    'findTemplate',
  );
}

function ensureMappingFillsTemplate(campaign: CampaignRow, template: TemplateSource): void {
  try {
    buildTemplateOutbound(template, campaign.variables, SAMPLE_CONTACT);
  } catch (err) {
    if (err instanceof TemplateParamError) throw new HttpError(400, err.code ?? 'INVALID_VARIABLES', err.message);
    throw err;
  }
}

// ───────────────────────── launch ─────────────────────────

const launchSchema = z.object({
  scheduledAt: z
    .string()
    .refine((v) => !Number.isNaN(Date.parse(v)), 'must be an ISO date string')
    .nullish(),
});

campaignRoutes.post('/:id/launch', async (c) => {
  const workspaceId = c.get('workspaceId');
  const { scheduledAt } = await parseBody(c, launchSchema, { allowEmpty: true });
  const campaign = await loadCampaign(workspaceId, c.req.param('id'));

  if (campaign.status !== 'draft' && campaign.status !== 'scheduled') {
    throw new HttpError(409, 'INVALID_STATUS', `A ${campaign.status} campaign cannot be launched`);
  }

  await requireAccount(workspaceId);

  const template = await loadTemplate(workspaceId, campaign.template_id);
  if (!template) throw new HttpError(400, 'TEMPLATE_REQUIRED', 'Choose a template before launching');
  if (template.status !== 'APPROVED') {
    throw new HttpError(400, 'TEMPLATE_NOT_APPROVED', `Template is ${template.status}; only APPROVED templates can be sent`);
  }
  ensureMappingFillsTemplate(campaign, template);

  // Rescheduling: throw away previously materialised, not-yet-sent recipients and rebuild the audience.
  if (campaign.status === 'scheduled') {
    ok(
      await supabase.from('campaign_recipients').delete().eq('campaign_id', campaign.id).eq('status', 'queued'),
      'clearQueuedRecipients',
    );
  }

  const prepared = await supabase.rpc('prepare_campaign_recipients', { p_campaign: campaign.id });
  ok(prepared, 'prepareRecipients');
  const total = Number(prepared.data ?? 0);
  if (total === 0) {
    throw new HttpError(400, 'EMPTY_AUDIENCE', 'No eligible contacts match this audience');
  }

  const usage = await getPlanUsage(workspaceId, { fresh: true });
  const remaining = remainingMessages(usage);
  if (remaining !== null && total > remaining) {
    // Roll back the prepared audience; the campaign stays a draft/scheduled as before.
    await supabase.from('campaign_recipients').delete().eq('campaign_id', campaign.id).eq('status', 'queued');
    throw new HttpError(
      402,
      'PLAN_LIMIT_MESSAGES',
      `This campaign has ${total} recipients but your free trial has only ${remaining} message${remaining === 1 ? '' : 's'} left (${usage.messages_used} of ${usage.messages_limit} used). Shrink the audience or upgrade to Pro.`,
    );
  }

  const snapshot: TemplateSnapshot = {
    name: template.name,
    language: template.language,
    category: template.category,
    parameter_format: template.parameter_format,
    components: template.components,
  };

  const when = scheduledAt ? new Date(scheduledAt) : null;
  const isFuture = when !== null && when.getTime() > Date.now() + 5_000;
  const now = new Date().toISOString();

  const res = await supabase
    .from('campaigns')
    .update(
      isFuture
        ? { template_snapshot: snapshot, status: 'scheduled', scheduled_at: when.toISOString(), started_at: null }
        : { template_snapshot: snapshot, status: 'sending', scheduled_at: null, started_at: now, completed_at: null },
    )
    .eq('id', campaign.id)
    .eq('workspace_id', workspaceId)
    .in('status', ['draft', 'scheduled'])
    .select('*')
    .maybeSingle();
  const updated = one<CampaignRow>(res, 'launchCampaign');
  if (!updated) throw new HttpError(409, 'INVALID_STATUS', 'Campaign was changed by someone else; reload and retry');

  if (updated.status === 'sending') worker.kick();
  return c.json({ campaign: updated });
});

// ───────────────────────── cancel ─────────────────────────

campaignRoutes.post('/:id/cancel', async (c) => {
  const workspaceId = c.get('workspaceId');
  const campaign = await loadCampaign(workspaceId, c.req.param('id'));

  const res = await supabase
    .from('campaigns')
    .update({ status: 'cancelled', completed_at: new Date().toISOString() })
    .eq('id', campaign.id)
    .in('status', ['scheduled', 'sending', 'paused'])
    .select('*')
    .maybeSingle();
  const updated = one<CampaignRow>(res, 'cancelCampaign');
  if (!updated) throw new HttpError(409, 'INVALID_STATUS', `A ${campaign.status} campaign cannot be cancelled`);

  ok(
    await supabase
      .from('campaign_recipients')
      .update({ status: 'skipped' })
      .eq('campaign_id', campaign.id)
      .eq('status', 'queued'),
    'skipQueuedRecipients',
  );
  return c.json({ campaign: updated });
});

// ───────────────────────── pause / resume ─────────────────────────

campaignRoutes.post('/:id/pause', async (c) => {
  const campaign = await loadCampaign(c.get('workspaceId'), c.req.param('id'));
  const res = await supabase
    .from('campaigns')
    .update({ status: 'paused' })
    .eq('id', campaign.id)
    .in('status', ['sending', 'scheduled'])
    .select('*')
    .maybeSingle();
  const updated = one<CampaignRow>(res, 'pauseCampaign');
  if (!updated) throw new HttpError(409, 'INVALID_STATUS', `A ${campaign.status} campaign cannot be paused`);
  return c.json({ campaign: updated });
});

campaignRoutes.post('/:id/resume', async (c) => {
  const campaign = await loadCampaign(c.get('workspaceId'), c.req.param('id'));
  const res = await supabase
    .from('campaigns')
    .update({ status: 'sending' })
    .eq('id', campaign.id)
    .eq('status', 'paused')
    .select('*')
    .maybeSingle();
  const updated = one<CampaignRow>(res, 'resumeCampaign');
  if (!updated) throw new HttpError(409, 'INVALID_STATUS', `A ${campaign.status} campaign cannot be resumed`);
  worker.kick();
  return c.json({ campaign: updated });
});

// ───────────────────────── test send ─────────────────────────

const testSchema = z.object({
  phone: z
    .string()
    .transform((v) => v.replace(/[\s\-().+]/g, ''))
    .pipe(z.string().regex(/^[0-9]{7,15}$/, 'must be 7-15 digits, international format without +')),
});

campaignRoutes.post('/:id/test', async (c) => {
  const workspaceId = c.get('workspaceId');
  const userId = c.get('userId');
  const { phone } = await parseBody(c, testSchema);
  const campaign = await loadCampaign(workspaceId, c.req.param('id'));
  const account = await requireAccount(workspaceId);
  await assertCanSend(workspaceId, 1);

  const current = await loadTemplate(workspaceId, campaign.template_id);
  if (current && current.status !== 'APPROVED') {
    throw new HttpError(400, 'TEMPLATE_NOT_APPROVED', `Template is ${current.status}; only APPROVED templates can be sent`);
  }
  const source: TemplateSource | null = campaign.template_snapshot ?? current;
  if (!source) throw new HttpError(400, 'TEMPLATE_REQUIRED', 'Choose a template before sending a test');

  const contact = one<ContactRow>(
    await supabase.from('contacts').select(CONTACT_COLUMNS).eq('workspace_id', workspaceId).eq('phone', phone).maybeSingle(),
    'findContactByPhone',
  );

  let outbound;
  try {
    outbound = buildTemplateOutbound(source, campaign.variables, contact ?? { phone, name: null, email: null, attributes: {} });
  } catch (err) {
    if (err instanceof TemplateParamError) throw new HttpError(400, err.code ?? 'INVALID_VARIABLES', err.message);
    throw err;
  }

  if (!contact) {
    // Unknown number: send without touching the inbox or campaign stats.
    const waMessageId = await sendToMeta(account, phone, outbound);
    return c.json({ ok: true, waMessageId });
  }

  const message = await sendAndPersist(account, { workspaceId, contactId: contact.id, phone }, outbound, {
    sentBy: userId,
  });
  return c.json({ ok: true, waMessageId: message.wa_message_id });
});
