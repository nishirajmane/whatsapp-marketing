import type { TagColor } from './types'

/** Tag colour palette — class names are literal so Tailwind can see them. */
export const TAG_COLORS: Record<TagColor, { label: string; badge: string; dot: string; swatch: string }> = {
  emerald: {
    label: 'Emerald',
    badge: 'bg-emerald-500/12 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-400/12 dark:text-emerald-300 dark:ring-emerald-400/25',
    dot: 'bg-emerald-500',
    swatch: 'bg-emerald-500',
  },
  sky: {
    label: 'Sky',
    badge: 'bg-sky-500/12 text-sky-700 ring-sky-600/20 dark:bg-sky-400/12 dark:text-sky-300 dark:ring-sky-400/25',
    dot: 'bg-sky-500',
    swatch: 'bg-sky-500',
  },
  violet: {
    label: 'Violet',
    badge: 'bg-violet-500/12 text-violet-700 ring-violet-600/20 dark:bg-violet-400/12 dark:text-violet-300 dark:ring-violet-400/25',
    dot: 'bg-violet-500',
    swatch: 'bg-violet-500',
  },
  amber: {
    label: 'Amber',
    badge: 'bg-amber-500/15 text-amber-800 ring-amber-600/25 dark:bg-amber-400/12 dark:text-amber-300 dark:ring-amber-400/25',
    dot: 'bg-amber-500',
    swatch: 'bg-amber-500',
  },
  rose: {
    label: 'Rose',
    badge: 'bg-rose-500/12 text-rose-700 ring-rose-600/20 dark:bg-rose-400/12 dark:text-rose-300 dark:ring-rose-400/25',
    dot: 'bg-rose-500',
    swatch: 'bg-rose-500',
  },
  slate: {
    label: 'Slate',
    badge: 'bg-slate-500/12 text-slate-700 ring-slate-600/20 dark:bg-slate-400/15 dark:text-slate-300 dark:ring-slate-400/25',
    dot: 'bg-slate-500',
    swatch: 'bg-slate-500',
  },
  lime: {
    label: 'Lime',
    badge: 'bg-lime-500/15 text-lime-800 ring-lime-600/25 dark:bg-lime-400/12 dark:text-lime-300 dark:ring-lime-400/25',
    dot: 'bg-lime-500',
    swatch: 'bg-lime-500',
  },
  orange: {
    label: 'Orange',
    badge: 'bg-orange-500/12 text-orange-700 ring-orange-600/20 dark:bg-orange-400/12 dark:text-orange-300 dark:ring-orange-400/25',
    dot: 'bg-orange-500',
    swatch: 'bg-orange-500',
  },
}

export const TAG_COLOR_NAMES = Object.keys(TAG_COLORS) as TagColor[]

export function tagColor(color: string | null | undefined) {
  return TAG_COLORS[(color as TagColor) in TAG_COLORS ? (color as TagColor) : 'slate']
}

/** Avatar colour classes (deterministic by hash). */
export const AVATAR_COLORS = [
  'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  'bg-amber-500/20 text-amber-800 dark:text-amber-300',
  'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  'bg-teal-500/15 text-teal-700 dark:text-teal-300',
  'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300',
  'bg-lime-500/20 text-lime-800 dark:text-lime-300',
  'bg-orange-500/15 text-orange-700 dark:text-orange-300',
  'bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300',
] as const

/** Common IANA timezones for the workspace settings select. */
export const TIMEZONES: { value: string; label: string }[] = [
  { value: 'Asia/Kolkata', label: 'India (IST, UTC+05:30)' },
  { value: 'Asia/Dubai', label: 'Dubai (GST, UTC+04:00)' },
  { value: 'Asia/Karachi', label: 'Pakistan (PKT, UTC+05:00)' },
  { value: 'Asia/Dhaka', label: 'Bangladesh (BST, UTC+06:00)' },
  { value: 'Asia/Kathmandu', label: 'Nepal (NPT, UTC+05:45)' },
  { value: 'Asia/Colombo', label: 'Sri Lanka (UTC+05:30)' },
  { value: 'Asia/Singapore', label: 'Singapore (SGT, UTC+08:00)' },
  { value: 'Asia/Jakarta', label: 'Jakarta (WIB, UTC+07:00)' },
  { value: 'Asia/Riyadh', label: 'Riyadh (AST, UTC+03:00)' },
  { value: 'Asia/Tokyo', label: 'Tokyo (JST, UTC+09:00)' },
  { value: 'Australia/Sydney', label: 'Sydney (AEST/AEDT)' },
  { value: 'Africa/Lagos', label: 'Lagos (WAT, UTC+01:00)' },
  { value: 'Africa/Nairobi', label: 'Nairobi (EAT, UTC+03:00)' },
  { value: 'Africa/Johannesburg', label: 'Johannesburg (SAST, UTC+02:00)' },
  { value: 'Europe/London', label: 'London (GMT/BST)' },
  { value: 'Europe/Berlin', label: 'Berlin (CET/CEST)' },
  { value: 'Europe/Madrid', label: 'Madrid (CET/CEST)' },
  { value: 'America/New_York', label: 'New York (ET)' },
  { value: 'America/Chicago', label: 'Chicago (CT)' },
  { value: 'America/Denver', label: 'Denver (MT)' },
  { value: 'America/Los_Angeles', label: 'Los Angeles (PT)' },
  { value: 'America/Sao_Paulo', label: 'São Paulo (BRT, UTC-03:00)' },
  { value: 'America/Mexico_City', label: 'Mexico City (CST)' },
  { value: 'UTC', label: 'UTC' },
]

/** Quality rating → semantic tone. */
export const QUALITY_TONE: Record<string, 'success' | 'warning' | 'destructive' | 'muted'> = {
  GREEN: 'success',
  HIGH: 'success',
  YELLOW: 'warning',
  MEDIUM: 'warning',
  RED: 'destructive',
  LOW: 'destructive',
}

/** "TIER_1K" → "1K / 24h". */
export function formatTier(tier: string | null | undefined): string {
  if (!tier) return 'Unknown'
  const t = tier.replace(/^TIER_/, '')
  if (t === 'UNLIMITED') return 'Unlimited'
  if (/^\d+K$/.test(t)) return `${t} conversations / 24h`
  return t.replace(/_/g, ' ')
}
