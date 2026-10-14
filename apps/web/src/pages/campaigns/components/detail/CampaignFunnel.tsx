import { motion } from 'motion/react'
import { AlertOctagon, CheckCheck, Eye, MessageSquareReply, Send, Users } from 'lucide-react'

import { AnimatedNumber } from '@/components/shared/AnimatedNumber'
import { formatNumber, safePercent } from '@/lib/format'
import type { Campaign } from '@/lib/types'
import { cn } from '@/lib/utils'
import { campaignProgress, pct } from '../../campaignUtils'
import { CampaignProgressBar } from '../CampaignProgressBar'

const SEND_RATE_PER_SEC = 20

function eta(remaining: number) {
  const secs = Math.ceil(remaining / SEND_RATE_PER_SEC)
  if (secs < 60) return `~${Math.max(secs, 1)}s left`
  const mins = Math.round(secs / 60)
  return mins < 60 ? `~${mins} min left` : `~${Math.floor(mins / 60)}h ${mins % 60}m left`
}

export function CampaignFunnel({ campaign }: { campaign: Campaign }) {
  const total = campaign.total_recipients
  const hasBase = total > 0
  const stages = [
    { key: 'recipients', label: 'Recipients', value: total, icon: Users, color: 'bg-muted-foreground/40', tone: 'text-foreground' },
    { key: 'sent', label: 'Sent', value: campaign.sent_count, icon: Send, color: 'bg-chart-1', tone: 'text-primary-ink' },
    { key: 'delivered', label: 'Delivered', value: campaign.delivered_count, icon: CheckCheck, color: 'bg-chart-2', tone: 'text-info' },
    { key: 'read', label: 'Read', value: campaign.read_count, icon: Eye, color: 'bg-chart-4', tone: 'text-chart-4' },
    { key: 'replied', label: 'Replied', value: campaign.replied_count, icon: MessageSquareReply, color: 'bg-chart-3', tone: 'text-highlight-foreground dark:text-highlight' },
    { key: 'failed', label: 'Failed', value: campaign.failed_count, icon: AlertOctagon, color: 'bg-destructive', tone: 'text-destructive' },
  ]
  const processed = campaign.sent_count + campaign.failed_count
  const remaining = Math.max(total - processed, 0)
  const sending = campaign.status === 'sending'

  return (
    <section className="flex flex-col gap-4" aria-label="Delivery funnel">
      {sending ? (
        <div className="relative overflow-hidden rounded-xl border border-primary/25 bg-muted p-4 sm:p-5" role="status" aria-live="polite">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <p className="flex items-center gap-2 text-sm font-medium">
              <span className="relative flex size-2.5">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
                <span className="relative inline-flex size-2.5 rounded-full bg-primary" />
              </span>
              Sending — <span className="font-numeric">{formatNumber(processed)}</span> of <span className="font-numeric">{formatNumber(total)}</span>
            </p>
            <p className="font-numeric text-xs text-muted-foreground">
              {Math.round(campaignProgress(campaign))}% · {remaining ? eta(remaining) : 'finishing up'}
            </p>
          </div>
          <CampaignProgressBar counters={campaign} status={campaign.status} showLegend />
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {stages.map((s, i) => {
          const share = i === 0 ? 100 : safePercent(s.value, total)
          return (
            <div key={s.key} className="relative flex min-w-0 flex-col gap-2 overflow-hidden rounded-xl border bg-card p-4 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">{s.label}</span>
                <s.icon className={cn('size-4', s.tone)} aria-hidden />
              </div>
              <div className="text-2xl font-semibold tracking-tight">
                <AnimatedNumber value={s.value} />
              </div>
              <div className="flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                  <motion.div
                    className={cn('h-full rounded-full', s.color)}
                    initial={{ width: 0 }}
                    animate={{ width: `${hasBase ? share : 0}%` }}
                    transition={{ type: 'spring', stiffness: 80, damping: 18, delay: i * 0.04 }}
                  />
                </div>
                <span className="w-10 text-right font-numeric text-[11px] text-muted-foreground">{i === 0 ? '' : pct(share, hasBase, 0)}</span>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
