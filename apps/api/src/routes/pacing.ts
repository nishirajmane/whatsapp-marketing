import { Hono } from 'hono';
import { z } from 'zod';
import { ok, one } from '../lib/db.js';
import { HttpError } from '../lib/errors.js';
import { supabase } from '../lib/supabase.js';
import { parseBody } from '../lib/validate.js';
import { requireAdmin, type AppEnv } from '../middleware/auth.js';

export const pacingRoutes = new Hono<AppEnv>();

async function loadPacing(workspaceId: string): Promise<unknown> {
  const pacing = one<unknown>(await supabase.rpc('send_pacing', { p_workspace: workspaceId }), 'sendPacing');
  if (!pacing) throw new HttpError(500, 'DB_ERROR', 'Database error');
  return pacing;
}

pacingRoutes.get('/', async (c) => c.json(await loadPacing(c.get('workspaceId'))));

const updateSchema = z.object({
  daily_limit: z.number().int().min(1).max(1000),
  warmup_enabled: z.boolean(),
  frequency_cap_hours: z.number().int().min(0).max(720),
});

pacingRoutes.put('/', async (c) => {
  requireAdmin(c.get('role'));
  const workspaceId = c.get('workspaceId');
  const body = await parseBody(c, updateSchema);

  const current = one<{ warmup_started_at: string | null }>(
    await supabase.from('workspaces').select('warmup_started_at').eq('id', workspaceId).maybeSingle(),
    'findWorkspace',
  );
  if (!current) throw new HttpError(404, 'NOT_FOUND', 'Workspace not found');

  const patch: Record<string, unknown> = {
    daily_send_limit: body.daily_limit,
    warmup_enabled: body.warmup_enabled,
    frequency_cap_hours: body.frequency_cap_hours,
  };
  if (body.warmup_enabled && !current.warmup_started_at) patch.warmup_started_at = new Date().toISOString();

  ok(await supabase.from('workspaces').update(patch).eq('id', workspaceId), 'updatePacing');
  // No server-side pacing cache exists; the RPC is read fresh on every request.
  return c.json(await loadPacing(workspaceId));
});
