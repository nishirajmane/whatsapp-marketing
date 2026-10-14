import { useMemo, useState } from 'react'
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { BarChart3 } from 'lucide-react'

import { EmptyState } from '@/components/shared/EmptyState'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { Skeleton } from '@/components/ui/skeleton'
import { formatNumber, formatPattern } from '@/lib/format'
import type { DashboardSeriesPoint } from '@/lib/types'
import { cn } from '@/lib/utils'

const SERIES = ['sent', 'delivered', 'read', 'inbound'] as const
type SeriesKey = (typeof SERIES)[number]

const chartConfig = {
  sent: { label: 'Sent', color: 'var(--chart-1)' },
  delivered: { label: 'Delivered', color: 'var(--chart-2)' },
  read: { label: 'Read', color: 'var(--chart-4)' },
  inbound: { label: 'Replies', color: 'var(--chart-3)' },
} satisfies ChartConfig

export function ActivityChart({
  series,
  loading,
  days,
}: {
  series: DashboardSeriesPoint[] | undefined
  loading: boolean
  days: number
}) {
  const [hidden, setHidden] = useState<Set<SeriesKey>>(new Set())
  const totals = useMemo(() => {
    const t: Record<SeriesKey, number> = { sent: 0, delivered: 0, read: 0, inbound: 0 }
    for (const p of series ?? []) for (const k of SERIES) t[k] += p[k] ?? 0
    return t
  }, [series])
  const isEmpty = !loading && SERIES.every((k) => totals[k] === 0)

  const toggle = (key: SeriesKey) =>
    setHidden((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else if (next.size < SERIES.length - 1) next.add(key)
      return next
    })

  return (
    <section className="flex min-w-0 flex-col rounded-xl border bg-card shadow-xs" aria-labelledby="activity-title">
      <div className="flex flex-col gap-3 px-5 pt-4 sm:px-6">
        <div className="space-y-0.5">
          <h2 id="activity-title" className="text-base font-semibold tracking-tight">
            Message activity
          </h2>
          <p className="text-sm text-muted-foreground">Daily outbound delivery and customer replies · last {days} days</p>
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Toggle chart series">
          {SERIES.map((key) => {
            const active = !hidden.has(key)
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                onClick={() => toggle(key)}
                className={cn(
                  'inline-flex min-h-9 items-center gap-2 rounded-lg border px-2.5 text-left text-xs transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:min-h-8',
                  active ? 'bg-background shadow-xs' : 'border-dashed text-muted-foreground opacity-70 hover:opacity-100',
                )}
              >
                <span className="size-2.5 rounded-[3px]" style={{ background: active ? chartConfig[key].color : 'var(--muted-foreground)' }} aria-hidden />
                <span className="font-medium">{chartConfig[key].label}</span>
                <span className="font-numeric text-muted-foreground">{loading ? '…' : formatNumber(totals[key])}</span>
              </button>
            )
          })}
        </div>
      </div>
      <div className="px-2 pt-2 pb-3 sm:px-4">
        {loading ? (
          <Skeleton className="m-2 h-[240px] rounded-lg sm:h-[280px]" />
        ) : isEmpty ? (
          <EmptyState
            variant="plain"
            size="sm"
            icon={BarChart3}
            title="No message activity yet"
            description="Once you send campaigns or receive replies, daily volumes appear here."
            className="h-[240px] sm:h-[280px]"
          />
        ) : (
          <ChartContainer config={chartConfig} className="aspect-auto h-[240px] w-full sm:h-[280px]">
            <AreaChart data={series} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
              <defs>
                {SERIES.map((key) => (
                  <linearGradient key={key} id={`fill-${key}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={`var(--color-${key})`} stopOpacity={0.28} />
                    <stop offset="95%" stopColor={`var(--color-${key})`} stopOpacity={0.02} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis
                dataKey="date"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={24}
                tickFormatter={(v: string) => formatPattern(v, 'd MMM')}
              />
              <YAxis tickLine={false} axisLine={false} width={36} allowDecimals={false} tickMargin={4} />
              <ChartTooltip
                cursor={{ strokeDasharray: '3 3' }}
                content={
                  <ChartTooltipContent
                    indicator="dot"
                    labelFormatter={(_, payload) => formatPattern(String(payload?.[0]?.payload?.date ?? ''), 'EEE, d MMM yyyy')}
                  />
                }
              />
              {SERIES.filter((k) => !hidden.has(k)).map((key) => (
                <Area
                  key={key}
                  dataKey={key}
                  type="monotone"
                  stroke={`var(--color-${key})`}
                  strokeWidth={2}
                  fill={`url(#fill-${key})`}
                  activeDot={{ r: 4 }}
                  isAnimationActive
                />
              ))}
            </AreaChart>
          </ChartContainer>
        )}
      </div>
    </section>
  )
}
