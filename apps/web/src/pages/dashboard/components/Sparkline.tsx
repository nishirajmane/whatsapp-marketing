import { useId } from 'react'
import { Area, AreaChart, ResponsiveContainer } from 'recharts'

import type { DashboardSeriesPoint } from '@/lib/types'

/** Tiny trend line for StatCard's sparkline slot (~96×40). */
export function Sparkline({
  data,
  dataKey,
  color = 'var(--chart-1)',
}: {
  data: DashboardSeriesPoint[] | undefined
  dataKey: keyof Omit<DashboardSeriesPoint, 'date'>
  color?: string
}) {
  const id = useId().replace(/:/g, '')
  if (!data?.length || data.every((p) => !p[dataKey])) return null
  return (
    <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 96, height: 40 }}>
      <AreaChart data={data} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.3} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <Area
          type="monotone"
          dataKey={dataKey}
          stroke={color}
          strokeWidth={1.75}
          fill={`url(#spark-${id})`}
          dot={false}
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}
