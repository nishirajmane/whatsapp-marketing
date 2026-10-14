import { cn } from '@/lib/utils'

export type StatusKind = 'template' | 'campaign' | 'message' | 'recipient' | 'optIn' | 'whatsapp' | 'conversation' | 'quality'
export type StatusTone = 'success' | 'warning' | 'info' | 'destructive' | 'primary' | 'highlight' | 'muted'

type Def = { label: string; tone: StatusTone; pulse?: boolean }

/** Single source of truth for status colours & labels. */
export const STATUS_MAP: Record<StatusKind, Record<string, Def>> = {
  template: {
    APPROVED: { label: 'Approved', tone: 'success' },
    PENDING: { label: 'In review', tone: 'warning' },
    REJECTED: { label: 'Rejected', tone: 'destructive' },
    PAUSED: { label: 'Paused', tone: 'highlight' },
    DISABLED: { label: 'Disabled', tone: 'muted' },
    IN_APPEAL: { label: 'In appeal', tone: 'info' },
    PENDING_DELETION: { label: 'Deleting', tone: 'muted' },
    DELETED: { label: 'Deleted', tone: 'muted' },
    LIMIT_EXCEEDED: { label: 'Limit exceeded', tone: 'destructive' },
  },
  campaign: {
    draft: { label: 'Draft', tone: 'muted' },
    scheduled: { label: 'Scheduled', tone: 'info' },
    sending: { label: 'Sending', tone: 'primary', pulse: true },
    paused: { label: 'Paused', tone: 'warning' },
    completed: { label: 'Completed', tone: 'success' },
    cancelled: { label: 'Cancelled', tone: 'muted' },
    failed: { label: 'Failed', tone: 'destructive' },
  },
  message: {
    pending: { label: 'Sending', tone: 'muted', pulse: true },
    sent: { label: 'Sent', tone: 'info' },
    delivered: { label: 'Delivered', tone: 'success' },
    read: { label: 'Read', tone: 'primary' },
    failed: { label: 'Failed', tone: 'destructive' },
    received: { label: 'Received', tone: 'muted' },
  },
  recipient: {
    queued: { label: 'Queued', tone: 'muted' },
    sending: { label: 'Sending', tone: 'info', pulse: true },
    sent: { label: 'Sent', tone: 'info' },
    delivered: { label: 'Delivered', tone: 'success' },
    read: { label: 'Read', tone: 'primary' },
    failed: { label: 'Failed', tone: 'destructive' },
    skipped: { label: 'Skipped', tone: 'muted' },
  },
  optIn: {
    opted_in: { label: 'Opted in', tone: 'success' },
    pending: { label: 'Pending', tone: 'warning' },
    opted_out: { label: 'Opted out', tone: 'destructive' },
  },
  whatsapp: {
    connected: { label: 'Connected', tone: 'success' },
    error: { label: 'Error', tone: 'destructive' },
    disconnected: { label: 'Disconnected', tone: 'muted' },
  },
  conversation: {
    open: { label: 'Open', tone: 'primary' },
    closed: { label: 'Closed', tone: 'muted' },
  },
  quality: {
    GREEN: { label: 'High', tone: 'success' },
    YELLOW: { label: 'Medium', tone: 'warning' },
    RED: { label: 'Low', tone: 'destructive' },
    UNKNOWN: { label: 'Unknown', tone: 'muted' },
  },
}

export const TONE_CLASSES: Record<StatusTone, { badge: string; dot: string }> = {
  success: { badge: 'bg-success/10 text-success ring-success/25', dot: 'bg-success' },
  warning: { badge: 'bg-warning/10 text-warning ring-warning/25', dot: 'bg-warning' },
  info: { badge: 'bg-info/10 text-info ring-info/25', dot: 'bg-info' },
  destructive: { badge: 'bg-destructive/10 text-destructive ring-destructive/25', dot: 'bg-destructive' },
  primary: { badge: 'bg-muted text-primary-ink ring-primary/25', dot: 'bg-primary' },
  highlight: {
    badge: 'bg-highlight/20 text-highlight-foreground ring-highlight/40 dark:text-highlight',
    dot: 'bg-highlight',
  },
  muted: { badge: 'bg-muted text-muted-foreground ring-border', dot: 'bg-muted-foreground/60' },
}

export function getStatusDef(kind: StatusKind, status: string | null | undefined): Def {
  const key = status ?? ''
  return (
    STATUS_MAP[kind][key] ??
    STATUS_MAP[kind][key.toUpperCase()] ??
    STATUS_MAP[kind][key.toLowerCase()] ?? {
      label: key ? key.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase()) : 'Unknown',
      tone: 'muted',
    }
  )
}

export type StatusBadgeProps = {
  kind: StatusKind
  status: string | null | undefined
  /** override the label */
  label?: string
  size?: 'sm' | 'md'
  /** show the leading dot (default true) */
  dot?: boolean
  className?: string
}

/**
 * Consistent status pill for templates, campaigns, messages, recipients,
 * opt-in, WhatsApp connection, conversations and quality rating.
 *
 * @example <StatusBadge kind="template" status={t.status} />
 */
export function StatusBadge({ kind, status, label, size = 'md', dot = true, className }: StatusBadgeProps) {
  const def = getStatusDef(kind, status)
  const tone = TONE_CLASSES[def.tone]
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full font-medium whitespace-nowrap ring-1 ring-inset',
        size === 'sm' ? 'h-5 px-1.5 text-[11px]' : 'h-6 px-2 text-xs',
        tone.badge,
        className,
      )}
    >
      {dot ? (
        <span className="relative flex size-1.5">
          {def.pulse ? <span className={cn('absolute inline-flex size-full animate-ping rounded-full opacity-60', tone.dot)} /> : null}
          <span className={cn('relative inline-flex size-1.5 rounded-full', tone.dot)} />
        </span>
      ) : null}
      {label ?? def.label}
    </span>
  )
}
