import { Hono } from 'hono';
import { z } from 'zod';
import { requireAccount } from '../lib/accounts.js';
import { ok, one, rows } from '../lib/db.js';
import { HttpError, notFound } from '../lib/errors.js';
import { buildImageHeader, ensureMetaHandle, withHeaderFirst } from '../lib/mediaAssets.js';
import { metaDelete, metaGet, metaPost } from '../lib/meta.js';
import { supabase } from '../lib/supabase.js';
import type { TemplateComponent } from '../lib/templateParams.js';
import { parseBody } from '../lib/validate.js';
import type { AppEnv } from '../middleware/auth.js';
import type { TemplateRow } from '../types.js';

export const templateRoutes = new Hono<AppEnv>();

const CATEGORIES = ['MARKETING', 'UTILITY', 'AUTHENTICATION'] as const;
type Category = (typeof CATEGORIES)[number];

interface MetaTemplate {
  id: string;
  name: string;
  language: string;
  status?: string;
  category?: string;
  components?: TemplateComponent[];
  rejected_reason?: string;
  quality_score?: { score?: string } | string;
  parameter_format?: string;
}

interface MetaTemplatePage {
  data?: MetaTemplate[];
  paging?: { cursors?: { after?: string }; next?: string };
}

const normalizeCategory = (c: string | undefined): Category =>
  (CATEGORIES as readonly string[]).includes(c ?? '') ? (c as Category) : 'MARKETING';

function toDbRow(workspaceId: string, t: MetaTemplate) {
  const quality = typeof t.quality_score === 'string' ? t.quality_score : t.quality_score?.score;
  return {
    workspace_id: workspaceId,
    meta_template_id: t.id,
    name: t.name,
    language: t.language,
    category: normalizeCategory(t.category),
    status: t.status ?? 'PENDING',
    parameter_format: t.parameter_format === 'NAMED' ? 'NAMED' : 'POSITIONAL',
    components: t.components ?? [],
    rejected_reason: t.rejected_reason && t.rejected_reason !== 'NONE' ? t.rejected_reason : null,
    quality_score: quality && quality !== 'UNKNOWN' ? quality : null,
    synced_at: new Date().toISOString(),
  };
}

async function fetchAllRemoteTemplates(token: string, wabaId: string): Promise<MetaTemplate[]> {
  const all: MetaTemplate[] = [];
  let after: string | undefined;
  for (let page = 0; page < 100; page++) {
    const res = await metaGet<MetaTemplatePage>(token, `/${wabaId}/message_templates`, {
      fields: 'id,name,language,status,category,components,rejected_reason,quality_score,parameter_format',
      limit: 100,
      after,
    });
    all.push(...(res.data ?? []));
    after = res.paging?.next ? res.paging.cursors?.after : undefined;
    if (!after) break;
  }
  return all;
}

templateRoutes.post('/sync', async (c) => {
  const workspaceId = c.get('workspaceId');
  const account = await requireAccount(workspaceId);

  const remote = await fetchAllRemoteTemplates(account.accessToken, account.wabaId);

  const dbRows = remote.map((t) => toDbRow(workspaceId, t));
  for (let i = 0; i < dbRows.length; i += 100) {
    ok(
      await supabase
        .from('templates')
        .upsert(dbRows.slice(i, i + 100), { onConflict: 'workspace_id,name,language' }),
      'syncTemplates',
    );
  }

  // Drop local rows whose Meta template no longer exists.
  const remoteIds = new Set(remote.map((t) => t.id));
  const local = rows<{ id: string; meta_template_id: string }>(
    await supabase
      .from('templates')
      .select('id, meta_template_id')
      .eq('workspace_id', workspaceId)
      .not('meta_template_id', 'is', null),
    'listLocalTemplates',
  );
  const stale = local.filter((t) => !remoteIds.has(t.meta_template_id)).map((t) => t.id);
  for (let i = 0; i < stale.length; i += 100) {
    ok(await supabase.from('templates').delete().in('id', stale.slice(i, i + 100)), 'deleteStaleTemplates');
  }

  return c.json({ synced: remote.length });
});

const createSchema = z.object({
  name: z.string().regex(/^[a-z0-9_]{1,512}$/, 'lowercase letters, digits and underscores only (max 512)'),
  language: z.string().trim().min(2).max(12),
  category: z.enum(CATEGORIES),
  components: z.array(z.object({ type: z.string() }).loose()).min(1),
  parameterFormat: z.enum(['POSITIONAL', 'NAMED']).optional(),
  /** Image header from the media library. Overrides any HEADER in `components`. */
  headerMedia: z.object({ assetId: z.string().uuid() }).optional(),
});

templateRoutes.post('/', async (c) => {
  const workspaceId = c.get('workspaceId');
  const account = await requireAccount(workspaceId);
  const parsedBody = await parseBody(c, createSchema);
  let components: object[] = parsedBody.components;
  if (parsedBody.headerMedia) {
    // headerMedia wins: any HEADER sent by the client is dropped and replaced.
    const asset = await ensureMetaHandle(workspaceId, parsedBody.headerMedia.assetId, account.accessToken);
    components = withHeaderFirst(parsedBody.components, buildImageHeader(asset.meta_handle!));
  }
  const body = { ...parsedBody, components };

  const created = await metaPost<{ id: string; status?: string; category?: string }>(
    account.accessToken,
    `/${account.wabaId}/message_templates`,
    {
      name: body.name,
      language: body.language,
      category: body.category,
      components: body.components,
      ...(body.parameterFormat ? { parameter_format: body.parameterFormat } : {}),
    },
  );

  const res = await supabase
    .from('templates')
    .upsert(
      {
        workspace_id: workspaceId,
        meta_template_id: created.id,
        name: body.name,
        language: body.language,
        category: normalizeCategory(created.category ?? body.category),
        status: created.status ?? 'PENDING',
        parameter_format: body.parameterFormat ?? 'POSITIONAL',
        components: body.components,
        rejected_reason: null,
        quality_score: null,
        synced_at: new Date().toISOString(),
      },
      { onConflict: 'workspace_id,name,language' },
    )
    .select('*')
    .single();

  return c.json({ template: one<TemplateRow>(res, 'createTemplate') });
});

templateRoutes.delete('/:id', async (c) => {
  const workspaceId = c.get('workspaceId');
  const id = z.string().uuid().safeParse(c.req.param('id'));
  if (!id.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid template id');

  const template = one<TemplateRow>(
    await supabase.from('templates').select('*').eq('id', id.data).eq('workspace_id', workspaceId).maybeSingle(),
    'findTemplate',
  );
  if (!template) throw notFound('Template');

  const account = await requireAccount(workspaceId);
  await metaDelete(account.accessToken, `/${account.wabaId}/message_templates`, {
    name: template.name,
    hsm_id: template.meta_template_id ?? undefined,
  });

  ok(await supabase.from('templates').delete().eq('id', template.id), 'deleteTemplate');
  return c.json({ ok: true });
});
