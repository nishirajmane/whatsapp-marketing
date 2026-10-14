import { motion } from 'motion/react'

import { formatNumber, safePercent } from '@/lib/format'
import type { CampaignStatus } from '@/lib/types'
import { cn } from '@/lib/utils'
import type { CampaignCounters } from '../campaignUtils'

/**
 * Stacked progress bar: read · delivered · sent · failed, as a share of recipients.
 * While sending, the unfilled track shimmers softly.
 */
export function CampaignProgressBar({
  counters,
  status,
  className,
  showLegend = false,
}: {
  counters: CampaignCounters
  status: CampaignStatus
  className?: string
  showLegend?: boolean
}) {
  const total = counters.total_recipients
  const read = safePercent(counters.read_count, total)
  const delivered = safePercent(counters.delivered_count - counters.read_count, total)
  const sent = safePercent(counters.sent_count - counters.delivered_count, total)
  const failed = safePercent(counters.failed_count, total)
  const segments = [
    { key: 'read', value: read, className: 'bg-chart-4', label: 'Read' },
    { key: 'delivered', value: delivered, className: 'bg-chart-2', label: 'Delivered' },
    { key: 'sent', value: sent, className: 'bg-chart-1', label: 'Sent' },
    { key: 'failed', value: failed, className: 'bg-destructive', label: 'Failed' },
  ]
  const processed = Math.min(read + delivered + sent + failed, 100)

  return (
    <div className={cn('space-y-1.5', className)}>
      <div
        className={cn('relative flex h-2 w-full overflow-hidden rounded-full bg-muted', status === 'sending' && 'animate-pulse-soft')}
        role="progressbar"
        aria-label="Campaign progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(processed)}
      >
        {segments.map((s) =>
          s.value > 0 ? (
            <motion.div
              key={s.key}
              className={cn('h-full first:rounded-l-full last:rounded-r-full', s.className)}
              initial={{ width: 0 }}
              animate={{ width: `${s.value}%` }}
              transition={{ type: 'spring', stiffness: 90, damping: 20 }}
              title={`${s.label}: ${s.value.toFixed(1)}%`}
            />
          ) : null,
        )}
      </div>
      {showLegend ? (
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
          {segments.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1">
              <span className={cn('size-2 rounded-full', s.className)} aria-hidden />
              {s.label}
            </span>
          ))}
          <span className="ml-auto font-numeric">
            {formatNumber(counters.sent_count + counters.failed_count)} / {formatNumber(total)}
          </span>
        </div>
      ) : null}
    </div>
  )
}
