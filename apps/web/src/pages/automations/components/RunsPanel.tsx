import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, CheckCircle2, Clock, PauseCircle, XCircle } from 'lucide-react'

import { Skeleton } from '@/components/ui/skeleton'
import { useWorkspaceId } from '@/hooks/useWorkspace'
import { listAutomationRuns } from '@/lib/api'
import { formatDateTime } from '@/lib/format'
import { qk } from '@/lib/queryKeys'
import type { AutoKey, T } from '@/lib/i18n/automations'
import { formatPhone } from '@/lib/phone'
import type { AutomationRunStatus } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Help } from './Bits'

/** Status is shown with colour, an icon and a word together. */
const STATUS: Record<AutomationRunStatus, { icon: typeof CheckCircle2; label: AutoKey; cls: string }> = {
  completed: { icon: CheckCircle2, label: 'stDone', cls: 'bg-success/15 text-success ring-success/40' },
  active: { icon: Clock, label: 'stRunning', cls: 'bg-warning/25 text-foreground ring-warning/60' },
  failed: { icon: XCircle, label: 'stProblem', cls: 'bg-destructive/15 text-destructive ring-destructive/40' },
  cancelled: { icon: PauseCircle, label: 'stCancelled', cls: 'bg-muted text-foreground ring-border' },
}

export function RunStatusPill({ status, t }: { status: AutomationRunStatus; t: T }) {
  const s = STATUS[status]
  return (
    <span className={cn('inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-[15px] font-semibold ring-1 ring-inset', s.cls)}>
      <s.icon className="size-4" aria-hidden />
      {t(s.label)}
    </span>
  )
}

/** Who entered this flow, where they are, and what went wrong. Refreshes every 30 seconds. */
export function RunsPanel({ automationId, stepCount, t }: { automationId: string; stepCount: number; t: T }) {
  const ws = useWorkspaceId()
  const runs = useQuery({
    queryKey: qk.automationRuns(ws, automationId),
    queryFn: ({ signal }) => listAutomationRuns(automationId, 50, signal),
    refetchInterval: 30_000,
  })

  return (
    <div className="space-y-3">
      <Help>
        {t('runsSub')} {t('runsRefresh')}
      </Help>
      {runs.isPending ? (
        <div className="space-y-3" aria-hidden>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : runs.isError ? (
        <p className="flex items-center gap-2 rounded-xl border p-4 text-lg">
          <AlertTriangle className="size-5 text-destructive" aria-hidden />
          {t('errGeneric')}
        </p>
      ) : !runs.data.length ? (
        <p className="rounded-xl border border-dashed p-6 text-center text-lg text-muted-foreground">{t('runsEmpty')}</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {runs.data.map((r) => (
            <li key={r.id} className="space-y-3 rounded-xl border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-lg font-semibold break-words">{r.contact?.name || t('runCustomer')}</p>
                  <p className="font-numeric text-[15px] text-muted-foreground">{formatPhone(r.contact?.phone)}</p>
                </div>
                <RunStatusPill status={r.status} t={t} />
              </div>
              <dl className="grid grid-cols-2 gap-2 text-[15px]">
                <div>
                  <dt className="text-muted-foreground">{t('stepOf', { n: Math.min(r.step_index + 1, Math.max(stepCount, 1)), total: stepCount })}</dt>
                </div>
                <div>
                  <dt className="text-muted-foreground">{r.status === 'active' ? t('runNext') : t('runStarted')}</dt>
                  <dd className="font-numeric">{formatDateTime(r.status === 'active' && r.next_run_at ? r.next_run_at : r.created_at)}</dd>
                </div>
              </dl>
              {r.last_error ? (
                <p className="rounded-lg bg-destructive/10 p-3 text-[15px] text-foreground">
                  <span className="font-semibold text-destructive">{t('runProblem')}: </span>
                  {r.last_error}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
