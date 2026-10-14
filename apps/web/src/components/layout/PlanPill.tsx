import { Link } from 'react-router'
import { Gauge } from 'lucide-react'

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { usePlanUsage } from '@/hooks/usePlanUsage'
import { meterTone, PLAN_PATH } from '@/lib/plan'
import { cn } from '@/lib/utils'

const TONE = {
  ok: 'text-muted-foreground',
  warn: 'border-warning/40 bg-warning/10 text-warning',
  full: 'border-destructive/40 bg-destructive/10 text-destructive',
} as const

/** "42/100 messages" trial usage pill → Settings → Plan & usage. Hidden for Pro / while loading. */
export function PlanPill({ className }: { className?: string }) {
  const { usage, isTrial } = usePlanUsage()
  if (!usage || !isTrial || usage.messages_limit === null) return null
  const tone = meterTone(usage.messages_used, usage.messages_limit)
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link
          to={PLAN_PATH}
          aria-label={`Free trial: ${usage.messages_used} of ${usage.messages_limit} messages used. View plan.`}
          className={cn(
            'inline-flex h-9 items-center gap-1.5 rounded-full border px-2.5 font-mono text-xs tabular-nums transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none md:h-8',
            TONE[tone],
            className,
          )}
        >
          <Gauge className="size-3.5 shrink-0" aria-hidden />
          {usage.messages_used}/{usage.messages_limit}
          <span className="hidden sm:inline">messages</span>
        </Link>
      </TooltipTrigger>
      <TooltipContent>
        Free trial · {usage.messages_used}/{usage.messages_limit} messages · {usage.contacts_used}/{usage.contacts_limit} contacts
      </TooltipContent>
    </Tooltip>
  )
}
