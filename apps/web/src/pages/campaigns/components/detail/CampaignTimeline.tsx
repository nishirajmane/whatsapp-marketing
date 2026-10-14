import { Ban, CalendarClock, CircleCheck, CirclePlus, OctagonX, Rocket } from 'lucide-react'

import { formatDateTime, formatRelativeLong } from '@/lib/format'
import type { Campaign } from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatInZone } from '../../campaignUtils'

type Item = { key: string; label: string; at: string | null; icon: typeof Rocket; tone: string; pending?: boolean }

export function CampaignTimeline({ campaign, timeZone }: { campaign: Campaign; timeZone: string }) {
  const items: Item[] = [{ key: 'created', label: 'Created', at: campaign.created_at, icon: CirclePlus, tone: 'bg-muted text-muted-foreground' }]
  if (campaign.scheduled_at)
    items.push({
      key: 'scheduled',
      label: campaign.status === 'scheduled' ? 'Scheduled to send' : 'Scheduled for',
      at: campaign.scheduled_at,
      icon: CalendarClock,
      tone: 'bg-info/12 text-info',
      pending: campaign.status === 'scheduled',
    })
  if (campaign.started_at) items.push({ key: 'started', label: 'Started sending', at: campaign.started_at, icon: Rocket, tone: 'bg-primary/12 text-primary' })
  if (campaign.status === 'sending') items.push({ key: 'sending', label: 'Sending in progress', at: null, icon: Rocket, tone: 'bg-primary/12 text-primary', pending: true })
  if (campaign.completed_at || ['completed', 'cancelled', 'failed'].includes(campaign.status)) {
    const map = {
      completed: { label: 'Completed', icon: CircleCheck, tone: 'bg-success/12 text-success' },
      cancelled: { label: 'Cancelled', icon: Ban, tone: 'bg-muted text-muted-foreground' },
      failed: { label: 'Failed', icon: OctagonX, tone: 'bg-destructive/10 text-destructive' },
    } as const
    const m = map[campaign.status as keyof typeof map] ?? map.completed
    items.push({ key: 'end', label: m.label, at: campaign.completed_at, icon: m.icon, tone: m.tone })
  }

  return (
    <section className="rounded-xl border bg-card p-5 shadow-xs" aria-labelledby="timeline-title">
      <h2 id="timeline-title" className="mb-4 text-base font-semibold tracking-tight">
        Timeline
      </h2>
      <ol className="relative space-y-4">
        {items.map((it, i) => (
          <li key={it.key} className="relative flex gap-3">
            {i < items.length - 1 ? <span aria-hidden className="absolute top-8 bottom-[-1rem] left-[15px] w-px bg-border" /> : null}
            <span className={cn('relative flex size-8 shrink-0 items-center justify-center rounded-full', it.tone, it.pending && 'animate-pulse-soft')}>
              <it.icon className="size-4" aria-hidden />
            </span>
            <div className="min-w-0 pt-1">
              <p className="text-sm font-medium">{it.label}</p>
              {it.at ? (
                <p className="text-xs text-muted-foreground" title={formatDateTime(it.at)}>
                  {formatInZone(it.at, timeZone)} · {formatRelativeLong(it.at)}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">Live counters update in real time</p>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
