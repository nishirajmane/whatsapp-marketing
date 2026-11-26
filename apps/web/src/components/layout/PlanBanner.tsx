import { useState } from 'react'
import { Link } from 'react-router'
import { AlertTriangle, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { usePlanUsage } from '@/hooks/usePlanUsage'
import { useWorkspace } from '@/hooks/useWorkspace'
import { meterTone, PLAN_PATH } from '@/lib/plan'
import { cn } from '@/lib/utils'

function readDismissed(key: string): boolean {
  try {
    return sessionStorage.getItem(key) === '1'
  } catch {
    return false
  }
}

/** Dismissible banner when a trial workspace reaches 80% of messages or contacts (re-shown at 100%). */
export function PlanBanner() {
  const { workspaceId } = useWorkspace()
  const { usage, isTrial } = usePlanUsage()
  const [, bump] = useState(0)
  if (usage?.plan === 'expired') {
    return (
      <div role="alert" className="flex items-center gap-2 border-b bg-destructive/10 px-3 py-2 text-sm sm:px-4">
        <AlertTriangle className="size-4 shrink-0 text-destructive" aria-hidden />
        <p className="min-w-0 flex-1 text-foreground">Your plan has expired, so you can no longer send messages. Renew your Pro plan to continue.</p>
        <Button asChild size="sm" variant="outline" className="h-8 shrink-0">
          <Link to="/checkout">Renew plan</Link>
        </Button>
      </div>
    )
  }
  if (!usage || !isTrial) return null

  const msgTone = meterTone(usage.messages_used, usage.messages_limit)
  const conTone = meterTone(usage.contacts_used, usage.contacts_limit)
  const full = msgTone === 'full' || conTone === 'full'
  if (msgTone === 'ok' && conTone === 'ok') return null

  const key = `nudge:plan-banner:${workspaceId}:${full ? 'full' : 'warn'}`
  if (readDismissed(key)) return null

  const text =
    msgTone === 'full'
      ? `You’ve used all ${usage.messages_limit} trial messages. Upgrade to Pro to keep sending.`
      : conTone === 'full'
        ? `You’ve reached the ${usage.contacts_limit}-contact trial limit. Upgrade to Pro to add more.`
        : msgTone === 'warn'
          ? `You’ve used ${usage.messages_used} of ${usage.messages_limit} trial messages.`
          : `You’re using ${usage.contacts_used} of ${usage.contacts_limit} trial contacts.`

  return (
    <div
      role="status"
      className={cn('flex items-center gap-2 border-b px-3 py-2 text-sm sm:px-4', full ? 'bg-destructive/10' : 'bg-warning/10')}
    >
      <AlertTriangle className={cn('size-4 shrink-0', full ? 'text-destructive' : 'text-warning')} aria-hidden />
      <p className="min-w-0 flex-1 text-foreground">{text}</p>
      <Button asChild size="sm" variant="outline" className="h-8 shrink-0">
        <Link to={PLAN_PATH}>View plan</Link>
      </Button>
      <Button
        size="icon"
        variant="ghost"
        className="size-9 shrink-0 md:size-8"
        aria-label="Dismiss"
        onClick={() => {
          try {
            sessionStorage.setItem(key, '1')
          } catch {
            /* ignore */
          }
          bump((n) => n + 1)
        }}
      >
        <X aria-hidden />
      </Button>
    </div>
  )
}
