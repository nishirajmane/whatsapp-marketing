import { CountingNumber } from '@/components/animate-ui/primitives/texts/counting-number'
import { formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

export type AnimatedNumberProps = {
  value: number | null | undefined
  /** 'number' (default, compacts ≥10K → "12.3K"), 'percent' (value is 0–100), 'integer' (no compacting) */
  format?: 'number' | 'percent' | 'integer'
  /** decimals for percent (default 1) */
  decimals?: number
  className?: string
}

/**
 * Animated count-up (animate-ui CountingNumber) in Geist Mono tabular figures.
 * Honors prefers-reduced-motion via the app-level MotionConfig.
 */
export function AnimatedNumber({ value, format = 'number', decimals = 1, className }: AnimatedNumberProps) {
  const v = Number.isFinite(value as number) ? (value as number) : 0
  const base = cn('font-numeric', className)

  if (format === 'percent') {
    const d = v === 0 || v === 100 ? 0 : decimals
    return (
      <span className={base} title={`${v.toFixed(2)}%`}>
        <CountingNumber number={Number(v.toFixed(d))} decimalPlaces={d} />%
      </span>
    )
  }

  if (format === 'number' && Math.abs(v) >= 10_000) {
    const [n, suffix] = Math.abs(v) >= 1_000_000 ? [v / 1_000_000, 'M'] : [v / 1_000, 'K']
    return (
      <span className={base} title={formatNumber(v)}>
        <CountingNumber number={Number(n.toFixed(1))} decimalPlaces={1} />
        {suffix}
      </span>
    )
  }

  return (
    <span className={base} title={formatNumber(v)}>
      <CountingNumber number={Math.round(v)} />
    </span>
  )
}
