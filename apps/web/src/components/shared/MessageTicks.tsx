import { AlertCircle, Clock3 } from 'lucide-react'

import type { MessageStatus, RecipientStatus } from '@/lib/types'
import { cn } from '@/lib/utils'

export type TickStatus = MessageStatus | RecipientStatus

export type MessageTicksProps = {
  status: TickStatus | null | undefined
  className?: string
  /** px, default 16 */
  size?: number
}

const LABELS: Partial<Record<TickStatus, string>> = {
  pending: 'Sending',
  queued: 'Queued',
  sending: 'Sending',
  sent: 'Sent',
  delivered: 'Delivered',
  read: 'Read',
  failed: 'Failed',
  skipped: 'Skipped',
}

/**
 * WhatsApp-style delivery ticks: pending ⏱ · sent ✓ · delivered ✓✓ · read ✓✓ (blue) · failed ⚠.
 * Renders nothing for inbound (`received`) messages.
 */
export function MessageTicks({ status, className, size = 16 }: MessageTicksProps) {
  if (!status || status === 'received') return null
  const label = LABELS[status] ?? status

  if (status === 'failed' || status === 'skipped') {
    return (
      <AlertCircle
        role="img"
        aria-label={label}
        className={cn('shrink-0 text-destructive', className)}
        style={{ width: size - 2, height: size - 2 }}
      />
    )
  }
  if (status === 'pending' || status === 'queued' || status === 'sending') {
    return (
      <Clock3
        role="img"
        aria-label={label}
        className={cn('shrink-0 text-wa-meta', className)}
        style={{ width: size - 4, height: size - 4 }}
      />
    )
  }

  const double = status === 'delivered' || status === 'read'
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox="0 0 18 12"
      width={size}
      height={(size * 12) / 18}
      className={cn('shrink-0', status === 'read' ? 'text-wa-tick' : 'text-wa-meta', className)}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {double ? (
        <>
          <path d="M1.5 6.5 4.6 9.6 11 2.6" />
          <path d="M7.4 8.6 8.6 9.6 15 2.6" />
        </>
      ) : (
        <path d="M3.5 6.5 6.6 9.6 13 2.6" />
      )}
    </svg>
  )
}
