/**
 * Formatting helpers — dates, numbers, percentages. All functions accept
 * null/undefined and return a safe fallback ("—" or "") instead of throwing.
 */
import {
  differenceInCalendarDays,
  format as dfFormat,
  formatDistanceToNowStrict,
  isThisYear,
  isToday,
  isValid,
  isYesterday,
  parseISO,
} from 'date-fns'

export type DateInput = string | number | Date | null | undefined

export const EMPTY = '—'

export function toDate(value: DateInput): Date | null {
  if (value === null || value === undefined || value === '') return null
  const d = value instanceof Date ? value : typeof value === 'number' ? new Date(value) : parseISO(value)
  return isValid(d) ? d : null
}

/** "just now", "5m ago", "3h ago", "2d ago", then "12 Mar" / "12 Mar 2024". */
export function formatRelative(value: DateInput, { addSuffix = true }: { addSuffix?: boolean } = {}): string {
  const d = toDate(value)
  if (!d) return EMPTY
  const diffMs = Date.now() - d.getTime()
  const abs = Math.abs(diffMs)
  if (abs < 45_000) return 'just now'
  if (abs < 7 * 24 * 3600_000) {
    const s = formatDistanceToNowStrict(d, { addSuffix: false })
      .replace(/ seconds?/, 's')
      .replace(/ minutes?/, 'm')
      .replace(/ hours?/, 'h')
      .replace(/ days?/, 'd')
    if (!addSuffix) return s
    return diffMs >= 0 ? `${s} ago` : `in ${s}`
  }
  return formatDate(d)
}

/** Long relative ("3 minutes ago") for tooltips/detail views. */
export function formatRelativeLong(value: DateInput): string {
  const d = toDate(value)
  if (!d) return EMPTY
  return formatDistanceToNowStrict(d, { addSuffix: true })
}

/**
 * Conversation-list timestamp (WhatsApp style):
 * today → "14:05", yesterday → "Yesterday", this week → "Mon", else "12/03/24".
 */
export function formatChatListTime(value: DateInput): string {
  const d = toDate(value)
  if (!d) return ''
  if (isToday(d)) return dfFormat(d, 'HH:mm')
  if (isYesterday(d)) return 'Yesterday'
  if (differenceInCalendarDays(new Date(), d) < 7) return dfFormat(d, 'EEE')
  return dfFormat(d, isThisYear(d) ? 'd MMM' : 'dd/MM/yy')
}

/** Bubble time: "14:05". */
export function formatChatTime(value: DateInput): string {
  const d = toDate(value)
  return d ? dfFormat(d, 'HH:mm') : ''
}

/** Day separator inside a thread: "Today", "Yesterday", "Monday", "12 March 2024". */
export function formatChatDay(value: DateInput): string {
  const d = toDate(value)
  if (!d) return ''
  if (isToday(d)) return 'Today'
  if (isYesterday(d)) return 'Yesterday'
  if (differenceInCalendarDays(new Date(), d) < 7) return dfFormat(d, 'EEEE')
  return dfFormat(d, isThisYear(d) ? 'd MMMM' : 'd MMMM yyyy')
}

/** "12 Mar" (this year) or "12 Mar 2024". */
export function formatDate(value: DateInput): string {
  const d = toDate(value)
  if (!d) return EMPTY
  return dfFormat(d, isThisYear(d) ? 'd MMM' : 'd MMM yyyy')
}

/** "12 Mar 2025, 14:05". */
export function formatDateTime(value: DateInput): string {
  const d = toDate(value)
  if (!d) return EMPTY
  return dfFormat(d, 'd MMM yyyy, HH:mm')
}

/** Arbitrary date-fns pattern with null-safety. */
export function formatPattern(value: DateInput, pattern: string): string {
  const d = toDate(value)
  return d ? dfFormat(d, pattern) : EMPTY
}

const compactFmt = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })
const intFmt = new Intl.NumberFormat('en-IN')

/** 1234 → "1.2K", 1_250_000 → "1.3M". */
export function formatCompact(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return EMPTY
  return Math.abs(value) < 1000 ? String(value) : compactFmt.format(value)
}

/** Grouped integer "12,34,567" (en-IN grouping). */
export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return EMPTY
  return intFmt.format(value)
}

/** Safe ratio 0..1 (0 when denominator is 0). */
export function safeRatio(numerator: number | null | undefined, denominator: number | null | undefined): number {
  const n = Number(numerator) || 0
  const d = Number(denominator) || 0
  if (d <= 0) return 0
  return Math.min(Math.max(n / d, 0), 1)
}

/** Safe percentage 0..100. */
export function safePercent(numerator: number | null | undefined, denominator: number | null | undefined): number {
  return safeRatio(numerator, denominator) * 100
}

/** "87.4%" — safe divide; "—" when denominator is 0 (unless `zeroAsDash: false`). */
export function formatPercent(
  numerator: number | null | undefined,
  denominator: number | null | undefined,
  { digits = 1, zeroAsDash = true }: { digits?: number; zeroAsDash?: boolean } = {},
): string {
  if (!Number(denominator) && zeroAsDash) return EMPTY
  const p = safePercent(numerator, denominator)
  return `${p.toFixed(p === 0 || p === 100 ? 0 : digits)}%`
}

/** Bytes → "1.2 MB". */
export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes < 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`
}

/** "Ada Lovelace" → "AL"; phone-only → last 2 digits. */
export function initials(name: string | null | undefined, fallback = '?'): string {
  const clean = (name ?? '').trim()
  if (!clean) return fallback
  if (/^[+\d\s()-]+$/.test(clean)) return clean.replace(/\D/g, '').slice(-2) || fallback
  const parts = clean.split(/\s+/).filter(Boolean)
  const first = parts[0]?.[0] ?? ''
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : ''
  return (first + last).toUpperCase() || fallback
}

/** Pluralise: plural(3, 'contact') → "3 contacts". */
export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${formatNumber(count)} ${count === 1 ? singular : pluralForm}`
}
