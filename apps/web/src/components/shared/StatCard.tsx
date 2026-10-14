import type { ComponentType, ReactNode, SVGProps } from 'react'
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'

import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { AnimatedNumber } from './AnimatedNumber'

export type StatCardProps = {
  label: ReactNode
  /** Numeric value (animated). Use `display` for non-numeric values. */
  value?: number | null
  /** 'number' | 'percent' (0–100) | 'integer' */
  format?: 'number' | 'percent' | 'integer'
  /** Render this instead of the animated number (e.g. "—", "Tier 1K"). */
  display?: ReactNode
  /** Change vs previous period, in % points or %; sign decides arrow. */
  delta?: number | null
  deltaLabel?: ReactNode
  /** When false, a negative delta is good (e.g. failed messages). Default true. */
  positiveIsGood?: boolean
  icon?: ComponentType<SVGProps<SVGSVGElement>>
  /** Icon tint: semantic tone. */
  tone?: 'primary' | 'success' | 'warning' | 'info' | 'destructive' | 'highlight' | 'muted'
  /** Small chart (e.g. a Recharts <ResponsiveContainer> sparkline ~ 40px tall). */
  sparkline?: ReactNode
  /** Footer text under the value. */
  hint?: ReactNode
  loading?: boolean
  className?: string
  onClick?: () => void
}

const TONES: Record<NonNullable<StatCardProps['tone']>, string> = {
  primary: 'bg-primary/10 text-primary',
  success: 'bg-success/12 text-success',
  warning: 'bg-warning/12 text-warning',
  info: 'bg-info/12 text-info',
  destructive: 'bg-destructive/10 text-destructive',
  highlight: 'bg-highlight/20 text-highlight-foreground dark:text-highlight',
  muted: 'bg-muted text-muted-foreground',
}

/**
 * KPI tile with animated number, optional delta, icon and sparkline slot.
 *
 * @example
 * <StatCard label="Delivered" value={98.2} format="percent" icon={CheckCheck} tone="success"
 *   delta={1.4} deltaLabel="vs last 14 days" loading={isLoading} />
 */
export function StatCard({
  label,
  value,
  format = 'number',
  display,
  delta,
  deltaLabel,
  positiveIsGood = true,
  icon: Icon,
  tone = 'primary',
  sparkline,
  hint,
  loading,
  className,
  onClick,
}: StatCardProps) {
  const hasDelta = typeof delta === 'number' && Number.isFinite(delta)
  const good = hasDelta && (delta === 0 ? null : positiveIsGood ? delta > 0 : delta < 0)
  const Interactive = onClick ? 'button' : 'div'

  return (
    <Interactive
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'group/stat relative flex min-w-0 flex-col gap-3 overflow-hidden rounded-xl border bg-card p-4 text-left text-card-foreground shadow-xs transition-[box-shadow,border-color] sm:p-5',
        onClick && 'hover:border-primary/30 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm font-medium text-muted-foreground">{label}</span>
        {Icon ? (
          <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-lg [&_svg]:size-4', TONES[tone])}>
            <Icon aria-hidden />
          </span>
        ) : null}
      </div>

      {loading ? (
        <div className="space-y-2">
          <Skeleton className="h-8 w-24" />
          <Skeleton className="h-3.5 w-32" />
        </div>
      ) : (
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="text-2xl font-semibold tracking-tight sm:text-[1.75rem] sm:leading-9">
              {display ?? <AnimatedNumber value={value} format={format} />}
            </div>
            {hasDelta || hint ? (
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted-foreground">
                {hasDelta ? (
                  <span
                    className={cn(
                      'inline-flex items-center gap-0.5 rounded-md px-1 py-0.5 font-numeric font-medium',
                      good === null && 'bg-muted text-muted-foreground',
                      good === true && 'bg-success/12 text-success',
                      good === false && 'bg-destructive/10 text-destructive',
                    )}
                  >
                    {delta! > 0 ? (
                      <ArrowUpRight className="size-3" aria-hidden />
                    ) : delta! < 0 ? (
                      <ArrowDownRight className="size-3" aria-hidden />
                    ) : (
                      <Minus className="size-3" aria-hidden />
                    )}
                    {Math.abs(delta!).toFixed(Math.abs(delta!) < 10 ? 1 : 0)}%
                  </span>
                ) : null}
                {deltaLabel ? <span>{deltaLabel}</span> : null}
                {hint ? <span className="truncate">{hint}</span> : null}
              </div>
            ) : null}
          </div>
          {sparkline ? <div className="h-10 w-24 shrink-0 opacity-90">{sparkline}</div> : null}
        </div>
      )}
    </Interactive>
  )
}
