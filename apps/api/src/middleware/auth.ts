import { createMiddleware } from 'hono/factory';
import { z } from 'zod';
import { one } from '../lib/db.js';
import { HttpError } from '../lib/errors.js';
import { supabase } from '../lib/supabase.js';
import type { MemberRole } from '../types.js';

export interface AppEnv {
  Variables: {
    userId: string;
    workspaceId: string;
    role: MemberRole;
  };
}

const TTL_MS = 60_000;
const MAX_ENTRIES = 5_000;

const tokenCache = new Map<string, { at: number; userId: string }>();
const memberCache = new Map<string, { at: number; role: MemberRole }>();

function remember<V extends { at: number }>(map: Map<string, V>, key: string, value: V): void {
  if (map.size >= MAX_ENTRIES) {
    const now = Date.now();
    for (const [k, v] of map) if (now - v.at >= TTL_MS) map.delete(k);
    if (map.size >= MAX_ENTRIES) map.clear();
  }
  map.set(key, value);
}

const uuid = z.string().uuid();

async function userIdForToken(token: string): Promise<string> {
  const hit = tokenCache.get(token);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.userId;

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, 'UNAUTHORIZED', 'Invalid or expired session');
  remember(tokenCache, token, { at: Date.now(), userId: data.user.id });
  return data.user.id;
}

async function roleFor(userId: string, workspaceId: string): Promise<MemberRole> {
  const key = `${userId}:${workspaceId}`;
  const hit = memberCache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.role;

  const row = one<{ role: MemberRole }>(
    await supabase
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', userId)
      .maybeSingle(),
    'membership',
  );
  if (!row) throw new HttpError(403, 'FORBIDDEN', 'You are not a member of this workspace');
  remember(memberCache, key, { at: Date.now(), role: row.role });
  return row.role;
}

/** Bearer token (Supabase access token) + `x-workspace-id` membership check. */
export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  const header = c.req.header('authorization') ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match?.[1]) throw new HttpError(401, 'UNAUTHORIZED', 'Missing bearer token');

  const workspaceId = uuid.safeParse(c.req.header('x-workspace-id'));
  if (!workspaceId.success) {
    throw new HttpError(400, 'WORKSPACE_REQUIRED', 'x-workspace-id header (uuid) is required');
  }

  const userId = await userIdForToken(match[1].trim());
  const role = await roleFor(userId, workspaceId.data);

  c.set('userId', userId);
  c.set('workspaceId', workspaceId.data);
  c.set('role', role);
  await next();
});

export function requireAdmin(role: MemberRole): void {
  if (role !== 'owner' && role !== 'admin') {
    throw new HttpError(403, 'FORBIDDEN', 'Only workspace owners and admins can do this');
  }
}
