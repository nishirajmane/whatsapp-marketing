import { Hono } from 'hono';
import { z } from 'zod';
import { ok, one, rows } from '../lib/db.js';
import { HttpError, notFound } from '../lib/errors.js';
import { supabase } from '../lib/supabase.js';
import { variableMappingSchema } from '../lib/templateParams.js';
import { parseBody } from '../lib/validate.js';
import type { AppEnv } from '../middleware/auth.js';
import type { AutomationRow } from '../types.js';
import { fireTagAdded } from '../webhooks/automations.js';
import { businessHoursSchema, legacyToSteps, stepsSchema, type FlowStep } from '../webhooks/flow.js';

export const automationRoutes = new Hono<AppEnv>();

const fields = {
  name: z.string().trim().min(1).max(120),
  trigger_type: z.enum(['keyword', 'welcome', 'tag_added']),
  keywords: z.array(z.string().trim().min(1).max(100)).max(50),
  match_type: z.enum(['exact', 'contains', 'starts_with']),
  is_active: z.boolean(),
  priority: z.number().int().min(-1000).max(1000),
  steps: z.array(z.unknown()),
  // Legacy single-reply fields (mapped into a one-step flow when `steps` is absent).
  response_type: z.enum(['text', 'template']),
  response_text: z.string().max(4096).nullable(),
  template_id: z.string().uuid().nullable(),
  template_variables: variableMappingSchema,
  cooldown_hours: z.number().int().min(0).max(720),
  business_hours: businessHoursSchema.nullable(),
  trigger_tag_id: z.string().uuid().nullable(),
};

const createSchema = z.object({
  name: fields.name,
  trigger_type: fields.trigger_type.default('keyword'),
  keywords: fields.keywords.default([]),
  match_type: fields.match_type.default('contains'),
  is_active: fields.is_active.default(true),
  priority: fields.priority.default(0),
  steps: fields.steps.optional(),
  response_type: fields.response_type.optional(),
  response_text: fields.response_text.optional(),
  template_id: fields.template_id.optional(),
  template_variables: fields.template_variables.optional(),
  cooldown_hours: fields.cooldown_hours.default(24),
  business_hours: fields.business_hours.optional(),
  trigger_tag_id: fields.trigger_tag_id.optional(),
});

const updateSchema = z.object({
  name: fields.name.optional(),
  trigger_type: fields.trigger_type.optional(),
  keywords: fields.keywords.optional(),
  match_type: fields.match_type.optional(),
  is_active: fields.is_active.optional(),
  priority: fields.priority.optional(),
  steps: fields.steps.optional(),
  response_type: fields.response_type.optional(),
  response_text: fields.response_text.optional(),
  template_id: fields.template_id.optional(),
  template_variables: fields.template_variables.optional(),
  cooldown_hours: fields.cooldown_hours.optional(),
  business_hours: fields.business_hours.optional(),
  trigger_tag_id: fields.trigger_tag_id.optional(),
});

const bad = (message: string) => new HttpError(400, 'VALIDATION_ERROR', message);

/** Validate steps and that referenced templates (APPROVED) and tags belong to the workspace. */
async function checkSteps(workspaceId: string, input: unknown[]): Promise<FlowStep[]> {
  const parsed = stepsSchema.safeParse(input);
  if (!parsed.success) {
    throw bad(parsed.error.issues.map((i) => `steps.${i.path.join('.')}: ${i.message}`).join('; '));
  }
  const steps = parsed.data;

  const templateIds = [...new Set(steps.flatMap((s) => (s.type === 'template' ? [s.template_id] : [])))];
  if (templateIds.length > 0) {
    const found = rows<{ id: string; status: string }>(
      await supabase.from('templates').select('id, status').eq('workspace_id', workspaceId).in('id', templateIds),
      'checkStepTemplates',
    );
    for (const id of templateIds) {
      const t = found.find((f) => f.id === id);
      if (!t) throw bad('steps: template not found in this workspace');
      if (t.status !== 'APPROVED') throw bad('steps: template must be APPROVED');
    }
  }
  await checkTags(workspaceId, steps.flatMap((s) => (s.type === 'tag' ? [s.tag_id] : [])));
  return steps;
}

async function checkTags(workspaceId: string, ids: string[]): Promise<void> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return;
  const found = rows<{ id: string }>(
    await supabase.from('tags').select('id').eq('workspace_id', workspaceId).in('id', unique),
    'checkTags',
  );
  if (found.length !== unique.length) throw bad('tag not found in this workspace');
}

/** Mirror the first sendable step into the legacy columns so older clients keep rendering. */
function legacyColumns(steps: FlowStep[]): Record<string, unknown> {
  const first = steps.find((s) => s.type === 'text' || s.type === 'template');
  if (first?.type === 'template') {
    return { response_type: 'template', response_text: null, template_id: first.template_id, template_variables: first.variables };
  }
  if (first?.type === 'text') {
    return { response_type: 'text', response_text: first.text, template_id: null, template_variables: {} };
  }
  return {};
}

function assertTrigger(trigger: string, keywords: string[], tagId: string | null | undefined): void {
  if (trigger === 'keyword' && keywords.length === 0) throw bad('keywords: at least one keyword is required');
  if (trigger === 'tag_added' && !tagId) throw bad('trigger_tag_id: required for tag_added automations');
}

automationRoutes.post('/', async (c) => {
  const workspaceId = c.get('workspaceId');
  const body = await parseBody(c, createSchema);

  const rawSteps = body.steps ?? legacyToSteps(body);
  const steps = await checkSteps(workspaceId, rawSteps);
  assertTrigger(body.trigger_type, body.keywords, body.trigger_tag_id);
  if (body.trigger_tag_id) await checkTags(workspaceId, [body.trigger_tag_id]);

  const res = await supabase
    .from('automations')
    .insert({
      workspace_id: workspaceId,
      name: body.name,
      trigger_type: body.trigger_type,
      keywords: body.trigger_type === 'keyword' ? body.keywords : [],
      match_type: body.match_type,
      is_active: body.is_active,
      priority: body.priority,
      steps,
      cooldown_hours: body.cooldown_hours,
      business_hours: body.business_hours ?? null,
      trigger_tag_id: body.trigger_type === 'tag_added' ? (body.trigger_tag_id ?? null) : null,
      ...legacyColumns(steps),
    })
    .select('*')
    .single();
  ok(res, 'createAutomation');
  return c.json(res.data, 201);
});

automationRoutes.put('/:id', async (c) => {
  const workspaceId = c.get('workspaceId');
  const id = c.req.param('id');
  const body = await parseBody(c, updateSchema);

  const current = one<AutomationRow>(
    await supabase.from('automations').select('*').eq('id', id).eq('workspace_id', workspaceId).maybeSingle(),
    'findAutomation',
  );
  if (!current) throw notFound('Automation');

  const patch: Record<string, unknown> = {};
  for (const key of ['name', 'trigger_type', 'keywords', 'match_type', 'is_active', 'priority', 'cooldown_hours', 'business_hours', 'trigger_tag_id'] as const) {
    if (body[key] !== undefined) patch[key] = body[key];
  }

  let rawSteps: unknown[] | undefined = body.steps;
  if (!rawSteps && (body.response_type !== undefined || body.response_text !== undefined || body.template_id !== undefined || body.template_variables !== undefined)) {
    rawSteps = legacyToSteps({
      response_type: body.response_type ?? current.response_type,
      response_text: body.response_text !== undefined ? body.response_text : current.response_text,
      template_id: body.template_id !== undefined ? body.template_id : current.template_id,
      template_variables: body.template_variables ?? current.template_variables,
    });
  }
  if (rawSteps) {
    const steps = await checkSteps(workspaceId, rawSteps);
    Object.assign(patch, { steps }, legacyColumns(steps));
  }

  const trigger = (patch.trigger_type as string | undefined) ?? current.trigger_type;
  const keywords = (patch.keywords as string[] | undefined) ?? current.keywords;
  const tagId = patch.trigger_tag_id !== undefined ? (patch.trigger_tag_id as string | null) : current.trigger_tag_id;
  assertTrigger(trigger, keywords, tagId);
  if (trigger !== 'tag_added') patch.trigger_tag_id = null;
  else if (patch.trigger_tag_id) await checkTags(workspaceId, [patch.trigger_tag_id as string]);
  if (trigger !== 'keyword') patch.keywords = [];

  if (Object.keys(patch).length === 0) return c.json(current);
  const res = await supabase.from('automations').update(patch).eq('id', id).eq('workspace_id', workspaceId).select('*').single();
  ok(res, 'updateAutomation');
  return c.json(res.data);
});

automationRoutes.delete('/:id', async (c) => {
  const workspaceId = c.get('workspaceId');
  const id = c.req.param('id');
  const existing = one<{ id: string }>(
    await supabase.from('automations').select('id').eq('id', id).eq('workspace_id', workspaceId).maybeSingle(),
    'findAutomation',
  );
  if (!existing) throw notFound('Automation');
  ok(await supabase.from('automations').delete().eq('id', id).eq('workspace_id', workspaceId), 'deleteAutomation');
  return c.json({ ok: true });
});

automationRoutes.get('/:id/runs', async (c) => {
  const workspaceId = c.get('workspaceId');
  const id = c.req.param('id');
  const limit = Math.min(200, Math.max(1, Number.parseInt(c.req.query('limit') ?? '50', 10) || 50));

  const existing = one<{ id: string }>(
    await supabase.from('automations').select('id').eq('id', id).eq('workspace_id', workspaceId).maybeSingle(),
    'findAutomation',
  );
  if (!existing) throw notFound('Automation');

  const data = rows<{
    id: string;
    contact_id: string;
    step_index: number;
    status: string;
    next_run_at: string;
    last_error: string | null;
    created_at: string;
    updated_at: string;
    contacts: { name: string | null; phone: string } | null;
  }>(
    await supabase
      .from('automation_runs')
      .select('id, contact_id, step_index, status, next_run_at, last_error, created_at, updated_at, contacts(name, phone)')
      .eq('automation_id', id)
      .eq('workspace_id', workspaceId)
      .order('created_at', { ascending: false })
      .limit(limit),
    'listAutomationRuns',
  );

  return c.json({
    runs: data.map(({ contacts, ...r }) => ({
      ...r,
      contact_name: contacts?.name ?? null,
      contact_phone: contacts?.phone ?? null,
    })),
  });
});

// Contact tags are written by the web app directly; it calls this afterwards so `tag_added` flows fire.
const tagAddedSchema = z.object({ contact_id: z.string().uuid(), tag_id: z.string().uuid() });

automationRoutes.post('/tag-added', async (c) => {
  const workspaceId = c.get('workspaceId');
  const body = await parseBody(c, tagAddedSchema);
  const link = one<{ contact_id: string }>(
    await supabase
      .from('contact_tags')
      .select('contact_id')
      .eq('workspace_id', workspaceId)
      .eq('contact_id', body.contact_id)
      .eq('tag_id', body.tag_id)
      .maybeSingle(),
    'findContactTag',
  );
  if (!link) throw notFound('Contact tag');
  await fireTagAdded(workspaceId, body.contact_id, body.tag_id);
  return c.json({ ok: true });
});
