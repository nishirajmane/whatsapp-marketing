import { HttpError } from './errors.js';
import { one } from './db.js';
import { limitMessage, remainingMessages, type PlanUsage } from './planLimits.js';
import { supabase } from './supabase.js';

export { clampToRemaining, remainingMessages, type PlanUsage } from './planLimits.js';

const CACHE_MS = 15_000;
const cache = new Map<string, { at: number; usage: PlanUsage }>();

export function invalidatePlanUsage(workspaceId: string): void {
  cache.delete(workspaceId);
}

export async function getPlanUsage(workspaceId: string, opts: { fresh?: boolean } = {}): Promise<PlanUsage> {
  const hit = cache.get(workspaceId);
  if (!opts.fresh && hit && Date.now() - hit.at < CACHE_MS) return hit.usage;
  const usage = one<PlanUsage>(await supabase.rpc('plan_usage', { p_workspace: workspaceId }), 'planUsage');
  if (!usage) throw new HttpError(500, 'DB_ERROR', 'Database error');
  cache.set(workspaceId, { at: Date.now(), usage });
  return usage;
}

/** Throws 402 PLAN_LIMIT_MESSAGES when a trial workspace cannot send `count` more messages. */
export async function assertCanSend(workspaceId: string, count = 1): Promise<void> {
  const usage = await getPlanUsage(workspaceId, { fresh: true });
  const remaining = remainingMessages(usage);
  if (usage.plan === 'expired') {
    throw new HttpError(402, 'PLAN_EXPIRED', 'Your plan has expired, so you can no longer send messages. Renew your Pro plan to continue.');
  }
  if (remaining !== null && count > remaining) {
    throw new HttpError(402, 'PLAN_LIMIT_MESSAGES', limitMessage(usage));
  }
}
