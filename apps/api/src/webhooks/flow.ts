/** Pure helpers for multi-step automation flows (no I/O). */
import { z } from 'zod';
import { variableMappingSchema } from '../lib/templateParams.js';

export const MAX_STEPS = 10;

export const stepSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('text'), text: z.string().trim().min(1).max(4096) }),
  z.object({
    type: z.literal('template'),
    template_id: z.string().uuid(),
    variables: variableMappingSchema.default({}),
  }),
  z.object({ type: z.literal('wait'), minutes: z.number().int().min(1).max(43200) }),
  z.object({ type: z.literal('tag'), tag_id: z.string().uuid(), op: z.enum(['add', 'remove']) }),
  z.object({ type: z.literal('stop') }),
]);
export type FlowStep = z.infer<typeof stepSchema>;

export const stepsSchema = z.array(stepSchema).min(1).max(MAX_STEPS);

const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;
const toMinutes = (s: string): number => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));

export const businessHoursSchema = z
  .object({
    days: z.array(z.number().int().min(1).max(7)).min(1).max(7),
    start: z.string().regex(HHMM),
    end: z.string().regex(HHMM),
  })
  .refine((v) => toMinutes(v.end) > toMinutes(v.start), { message: 'end must be after start' });
export type BusinessHours = z.infer<typeof businessHoursSchema>;

/** Steps for a legacy single-reply automation. Empty when the legacy fields have nothing to send. */
export function legacyToSteps(a: {
  response_type?: 'text' | 'template' | null;
  response_text?: string | null;
  template_id?: string | null;
  template_variables?: unknown;
}): unknown[] {
  if (a.response_type === 'template' && a.template_id) {
    return [{ type: 'template', template_id: a.template_id, variables: a.template_variables ?? {} }];
  }
  if (a.response_type === 'text' && a.response_text?.trim()) return [{ type: 'text', text: a.response_text.trim() }];
  return [];
}

// ───────────────────────── business hours ─────────────────────────

interface LocalParts {
  y: number;
  mo: number; // 1-12
  d: number;
  h: number;
  mi: number;
  isoDow: number; // Mon=1..Sun=7
}

const DOW: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

function safeZone(tz: string | null | undefined): string {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz || 'UTC' });
    return tz || 'UTC';
  } catch {
    return 'UTC';
  }
}

function localParts(at: Date, tz: string): LocalParts {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    weekday: 'short',
  }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return {
    y: Number(get('year')),
    mo: Number(get('month')),
    d: Number(get('day')),
    h: Number(get('hour')) % 24,
    mi: Number(get('minute')),
    isoDow: DOW[get('weekday')] ?? 1,
  };
}

/** UTC instant for a wall-clock time in `tz` (re-checks the offset to handle DST edges). */
function zonedToUtc(y: number, mo: number, d: number, h: number, mi: number, tz: string): Date {
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  let guess = wall;
  for (let i = 0; i < 2; i++) {
    const p = localParts(new Date(guess), tz);
    const shown = Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi);
    guess += wall - shown;
  }
  return new Date(guess);
}

/** True when `now` falls inside the configured business hours (workspace timezone). */
export function isWithinBusinessHours(now: Date, tz: string | null | undefined, hours: BusinessHours): boolean {
  const p = localParts(now, safeZone(tz));
  if (!hours.days.includes(p.isoDow)) return false;
  const minutes = p.h * 60 + p.mi;
  return minutes >= toMinutes(hours.start) && minutes < toMinutes(hours.end);
}

/** `now` if inside the hours; otherwise the start of the next open window. */
export function nextBusinessWindowStart(now: Date, tz: string | null | undefined, hours: BusinessHours): Date {
  const zone = safeZone(tz);
  if (isWithinBusinessHours(now, zone, hours)) return now;
  const p = localParts(now, zone);
  const sh = Number(hours.start.slice(0, 2));
  const sm = Number(hours.start.slice(3, 5));
  for (let offset = 0; offset <= 7; offset++) {
    // Calendar arithmetic on the local date (UTC used only as a day counter).
    const day = new Date(Date.UTC(p.y, p.mo - 1, p.d + offset));
    const isoDow = ((day.getUTCDay() + 6) % 7) + 1;
    if (!hours.days.includes(isoDow)) continue;
    const start = zonedToUtc(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate(), sh, sm, zone);
    if (start.getTime() > now.getTime()) return start;
  }
  return now;
}

// ───────────────────────── 24h window ─────────────────────────

const WINDOW_MS = 24 * 60 * 60 * 1000;

/** Free-form text may only be sent within 24h of the contact's last inbound message. */
export function canSendFreeText(lastInboundAt: string | null | undefined, now: Date = new Date()): boolean {
  if (!lastInboundAt) return false;
  return now.getTime() - new Date(lastInboundAt).getTime() < WINDOW_MS;
}
