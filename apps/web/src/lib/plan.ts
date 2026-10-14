import { toast } from 'sonner'

import { ApiError, getErrorMessage } from './api'
import type { PlanUsage } from './types'

export const PLAN_PATH = '/settings?tab=plan'
export const UPGRADE_EMAIL = 'manenishiraj@gmail.com'
export const UPGRADE_MAILTO = `mailto:${UPGRADE_EMAIL}?subject=${encodeURIComponent('Upgrade to Nudge Pro')}`

export type MeterTone = 'ok' | 'warn' | 'full'

/** Percentage 0–100 (0 for unlimited). */
export function usagePct(used: number, limit: number | null): number {
  if (limit === null || limit <= 0) return 0
  return Math.min(100, Math.round((used / limit) * 100))
}

export function meterTone(used: number, limit: number | null): MeterTone {
  if (limit === null) return 'ok'
  if (used >= limit) return 'full'
  return used / limit >= 0.8 ? 'warn' : 'ok'
}

/** Remaining allowance; `null` = unlimited. */
export function remaining(used: number, limit: number | null): number | null {
  return limit === null ? null : Math.max(0, limit - used)
}

/** Normalise API 402s and raw Postgres `PLAN_LIMIT_CONTACTS:` errors (direct Supabase writes) to an ApiError. */
export function asPlanLimitError(err: unknown): ApiError | null {
  if (err instanceof ApiError) {
    return err.code === 'PLAN_LIMIT_MESSAGES' || err.code === 'PLAN_LIMIT_CONTACTS' ? err : null
  }
  const message = typeof err === 'object' && err && 'message' in err ? String((err as { message: unknown }).message) : ''
  if (message.startsWith('PLAN_LIMIT_CONTACTS')) {
    return new ApiError(402, 'PLAN_LIMIT_CONTACTS', message.replace(/^PLAN_LIMIT_CONTACTS:\s*/, ''))
  }
  return null
}

export const isPlanLimitError = (err: unknown): boolean => asPlanLimitError(err) !== null

/** Toast an upgrade prompt for 402 PLAN_LIMIT_* errors. Returns true when handled. */
export function toastPlanLimit(err: unknown, navigate: (to: string) => void): boolean {
  const e = asPlanLimitError(err)
  if (!e) return false
  toast.error(e.code === 'PLAN_LIMIT_CONTACTS' ? 'Contact limit reached' : 'Message limit reached', {
    description: getErrorMessage(e),
    action: { label: 'Upgrade', onClick: () => navigate(PLAN_PATH) },
  })
  return true
}

export type { PlanUsage }
