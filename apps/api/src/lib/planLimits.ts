/** Pure plan-limit math (no I/O) so it can be unit-tested. */

export interface PlanUsage {
  plan: 'trial' | 'pro' | 'expired';
  messages_used: number;
  messages_limit: number | null;
  contacts_used: number;
  contacts_limit: number | null;
}

/** Messages still allowed; `null` means unlimited. Never negative. */
export function remainingMessages(usage: Pick<PlanUsage, 'messages_used' | 'messages_limit'>): number | null {
  if (usage.messages_limit === null) return null;
  return Math.max(0, usage.messages_limit - usage.messages_used);
}

/** How many of `count` requested sends fit in the remaining allowance. */
export function clampToRemaining(count: number, remaining: number | null): number {
  const n = Math.max(0, Math.floor(count));
  return remaining === null ? n : Math.min(n, remaining);
}

export function limitMessage(usage: Pick<PlanUsage, 'messages_used' | 'messages_limit'>): string {
  return `Your free trial includes ${usage.messages_limit ?? 100} messages (${usage.messages_used} used). Upgrade to Pro to keep sending.`;
}
