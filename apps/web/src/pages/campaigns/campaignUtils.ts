/**
 * Page-private helpers for campaigns (rates, error copy, timezone maths).
 */
import { ApiError, getErrorMessage } from '@/lib/api'
import { safePercent } from '@/lib/format'
import type { Audience, Campaign, CampaignStatus } from '@/lib/types'

export type CampaignCounters = Pick<
  Campaign,
  'total_recipients' | 'sent_count' | 'delivered_count' | 'read_count' | 'failed_count' | 'replied_count'
>

/** Recipients processed so far (sent or failed) as 0–100 of total. */
export function campaignProgress(c: Pick<Campaign, 'total_recipients' | 'sent_count' | 'failed_count'>) {
  return safePercent((c.sent_count ?? 0) + (c.failed_count ?? 0), c.total_recipients)
}

export function campaignRates(c: CampaignCounters) {
  const total = c.total_recipients
  return {
    sent: safePercent(c.sent_count, total),
    delivered: safePercent(c.delivered_count, total),
    read: safePercent(c.read_count, total),
    replied: safePercent(c.replied_count, total),
    failed: safePercent(c.failed_count, total),
  }
}

/** "87%" / "—" for a 0..100 value when the base is empty. */
export function pct(value: number, hasBase: boolean, digits = 1) {
  if (!hasBase) return '—'
  return `${value.toFixed(value === 0 || value === 100 || value >= 99.95 ? 0 : digits)}%`
}

export const ACTIVE_STATUSES: CampaignStatus[] = ['scheduled', 'sending']
export const isLive = (status: CampaignStatus) => status === 'sending' || status === 'scheduled'

export const DEFAULT_AUDIENCE: Audience = { type: 'all', tag_ids: [], include_pending: false, exclude_messaged: true }

export function normalizeAudience(a: Partial<Audience> | null | undefined): Audience {
  return {
    type: a?.type === 'tags' ? 'tags' : 'all',
    tag_ids: Array.isArray(a?.tag_ids) ? a.tag_ids : [],
    include_pending: !!a?.include_pending,
    exclude_messaged: a?.exclude_messaged !== false,
  }
}

/** Friendly copy for API errors returned by launch/test/cancel. */
export function campaignErrorMessage(err: unknown): { title: string; description: string; action?: 'settings' | 'template' | 'audience' | 'reload' | 'plan' } {
  if (err instanceof ApiError) {
    switch (err.code) {
      case 'EMPTY_AUDIENCE':
        return {
          title: 'No one to send to',
          description: 'No eligible contacts match this audience. Opted-out contacts are always excluded — widen the audience or include pending opt-ins.',
          action: 'audience',
        }
      case 'TEMPLATE_NOT_APPROVED':
        return { title: 'Template not approved', description: `${err.message}. Pick an approved template or sync templates from Meta.`, action: 'template' }
      case 'TEMPLATE_REQUIRED':
        return { title: 'Template missing', description: 'Choose a template before launching.', action: 'template' }
      case 'INVALID_VARIABLES':
        return { title: 'Variables need attention', description: err.message, action: 'template' }
      case 'WHATSAPP_NOT_CONNECTED':
        return { title: 'WhatsApp not connected', description: 'Connect your WhatsApp number in Settings first.', action: 'settings' }
      case 'INVALID_STATUS':
        return { title: 'Campaign already changed', description: `${err.message}. Reload to see its latest status.`, action: 'reload' }
      case 'PLAN_LIMIT_MESSAGES':
        return { title: 'Trial message limit', description: err.message, action: 'plan' }
      case 'VALIDATION_ERROR':
        return { title: 'Check your input', description: err.message }
    }
  }
  return { title: 'Something went wrong', description: getErrorMessage(err) }
}

// ───────────────────────── timezone maths (no extra deps) ─────────────────────────

function partsIn(date: Date, timeZone: string) {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
  const p: Record<string, string> = {}
  for (const part of dtf.formatToParts(date)) p[part.type] = part.value
  return {
    year: Number(p.year),
    month: Number(p.month),
    day: Number(p.day),
    hour: Number(p.hour) % 24,
    minute: Number(p.minute),
    second: Number(p.second),
  }
}

/** Offset (ms) of `timeZone` from UTC at `date`. */
function tzOffset(date: Date, timeZone: string) {
  const p = partsIn(date, timeZone)
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)
  return asUtc - Math.floor(date.getTime() / 1000) * 1000
}

export function isValidTimeZone(tz: string | null | undefined): tz is string {
  if (!tz) return false
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

/** Wall-clock date ('yyyy-MM-dd') + time ('HH:mm') in `timeZone` → UTC Date. */
export function zonedToUtc(dateStr: string, timeStr: string, timeZone: string): Date | null {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr)
  const tm = /^(\d{1,2}):(\d{2})$/.exec(timeStr)
  if (!dm || !tm) return null
  const guess = Date.UTC(Number(dm[1]), Number(dm[2]) - 1, Number(dm[3]), Number(tm[1]), Number(tm[2]))
  const off1 = tzOffset(new Date(guess), timeZone)
  let ts = guess - off1
  const off2 = tzOffset(new Date(ts), timeZone)
  if (off2 !== off1) ts = guess - off2
  return new Date(ts)
}

/** UTC Date → wall-clock parts in `timeZone`. */
export function utcToZoned(date: Date, timeZone: string): { date: string; time: string } {
  const p = partsIn(date, timeZone)
  const pad = (n: number) => String(n).padStart(2, '0')
  return { date: `${p.year}-${pad(p.month)}-${pad(p.day)}`, time: `${pad(p.hour)}:${pad(p.minute)}` }
}

export function formatInZone(date: Date | string | null | undefined, timeZone: string, withZone = true) {
  if (!date) return '—'
  const d = typeof date === 'string' ? new Date(date) : date
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    ...(withZone ? { timeZoneName: 'short' } : {}),
  }).format(d)
}

export const localTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone
