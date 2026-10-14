import { meterTone, usagePct } from '@/lib/plan'
import { formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

const BAR = { ok: 'bg-primary', warn: 'bg-warning', full: 'bg-destructive' } as const
const TEXT = { ok: 'text-muted-foreground', warn: 'text-warning', full: 'text-destructive' } as const

/** Usage meter: green → amber at 80% → red at 100%. `limit === null` renders "Unlimited". */
export function UsageMeter({
  label,
  used,
  limit,
  unit,
  className,
}: {
  label: string
  used: number
  limit: number | null
  unit: string
  className?: string
}) {
  const tone = meterTone(used, limit)
  const pct = usagePct(used, limit)
  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-medium">{label}</span>
        <span className={cn('font-mono text-sm tabular-nums', TEXT[tone])}>
          {limit === null ? (
            <>
              {formatNumber(used)} {unit} · Unlimited
            </>
          ) : (
            <>
              {formatNumber(used)} / {formatNumber(limit)}
              {tone === 'full' ? ' · limit reached' : ''}
            </>
          )}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={limit ?? undefined}
        aria-valuenow={limit === null ? undefined : Math.min(used, limit)}
        className="h-2 overflow-hidden rounded-full bg-muted"
      >
        <div
          className={cn('h-full rounded-full transition-[width] duration-500', limit === null ? 'bg-primary' : BAR[tone])}
          style={{ width: limit === null ? '100%' : `${pct}%` }}
        />
      </div>
    </div>
  )
}
