/** Pure send-pacing helpers. Mirror `effective_daily_cap` in supabase/migrations/0005_send_pacing.sql. */

export const WARMUP_WEEK1_CAP = 20;
export const WARMUP_WEEK2_CAP = 50;

/** Whole days elapsed since warm-up started (floor of seconds / 86400). */
export function warmupDay(startedAt: Date | string, now: Date = new Date()): number {
  const ms = now.getTime() - new Date(startedAt).getTime();
  return Math.floor(ms / 1000 / 86400);
}

export function effectiveDailyCap(
  w: { daily_limit: number; warmup_enabled: boolean; warmup_started_at: Date | string | null },
  now: Date = new Date(),
): number {
  if (w.warmup_enabled && w.warmup_started_at) {
    const days = warmupDay(w.warmup_started_at, now);
    if (days < 7) return Math.min(w.daily_limit, WARMUP_WEEK1_CAP);
    if (days < 14) return Math.min(w.daily_limit, WARMUP_WEEK2_CAP);
  }
  return w.daily_limit;
}

/** Calendar date (YYYY-MM-DD) of `now` in an IANA timezone; falls back to UTC for invalid zones. */
export function localDate(timeZone: string | null | undefined, now: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timeZone || 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}
