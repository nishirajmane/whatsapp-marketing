import { Link } from 'react-router'
import { ArrowRight, ChevronRight, Send } from 'lucide-react'

import { EmptyState } from '@/components/shared/EmptyState'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { formatNumber, formatRelative } from '@/lib/format'
import { CampaignProgressBar } from '@/pages/campaigns/components/CampaignProgressBar'
import { campaignRates, pct } from '@/pages/campaigns/campaignUtils'
import type { RecentCampaign } from '../useDashboard'

function when(c: RecentCampaign) {
  if (c.status === 'scheduled' && c.scheduled_at) return `Scheduled ${formatRelative(c.scheduled_at)}`
  if (c.started_at) return `Started ${formatRelative(c.started_at)}`
  return `Created ${formatRelative(c.created_at)}`
}

export function RecentCampaigns({ campaigns, loading }: { campaigns: RecentCampaign[] | undefined; loading: boolean }) {
  return (
    <section className="flex min-w-0 flex-col rounded-xl border bg-card shadow-xs" aria-labelledby="recent-campaigns-title">
      <div className="flex items-center justify-between gap-3 border-b px-5 py-4 sm:px-6">
        <div className="space-y-0.5">
          <h2 id="recent-campaigns-title" className="text-base font-semibold tracking-tight">
            Recent campaigns
          </h2>
          <p className="text-sm text-muted-foreground">Delivery and read rates of your latest broadcasts.</p>
        </div>
        <Button asChild variant="ghost" size="sm" className="shrink-0">
          <Link to="/campaigns">
            View all <ArrowRight data-icon="inline-end" />
          </Link>
        </Button>
      </div>
      {loading ? (
        <ul className="divide-y">
          {Array.from({ length: 4 }, (_, i) => (
            <li key={i} className="space-y-2.5 px-5 py-4 sm:px-6">
              <div className="flex justify-between gap-4">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
              <Skeleton className="h-2 w-full rounded-full" />
            </li>
          ))}
        </ul>
      ) : !campaigns?.length ? (
        <EmptyState
          variant="plain"
          size="sm"
          icon={Send}
          title="No campaigns yet"
          description="Broadcast an approved template to your opted-in contacts."
          action={
            <Button asChild size="sm">
              <Link to="/campaigns/new">New campaign</Link>
            </Button>
          }
        />
      ) : (
        <ul className="divide-y">
          {campaigns.map((c) => {
            const rates = campaignRates({ ...c, replied_count: 0 })
            const hasBase = c.total_recipients > 0
            return (
              <li key={c.id}>
                <Link
                  to={`/campaigns/${c.id}`}
                  className="group flex items-center gap-3 px-5 py-3.5 transition-colors outline-none hover:bg-accent/60 focus-visible:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset sm:px-6"
                >
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{c.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {when(c)} · <span className="font-numeric">{formatNumber(c.total_recipients)}</span> recipients
                        </p>
                      </div>
                      <StatusBadge kind="campaign" status={c.status} size="sm" />
                    </div>
                    {c.status !== 'draft' ? (
                      <div className="flex items-center gap-3">
                        <CampaignProgressBar counters={{ ...c, replied_count: 0 }} status={c.status} className="flex-1" />
                        <span className="shrink-0 text-xs text-muted-foreground">
                          <span className="font-numeric text-foreground">{pct(rates.delivered, hasBase, 0)}</span> deliv ·{' '}
                          <span className="font-numeric text-foreground">{pct(rates.read, hasBase, 0)}</span> read
                        </span>
                      </div>
                    ) : null}
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
