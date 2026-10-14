import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { AlertTriangle, CheckCheck, Eye, MessageSquareReply, MessagesSquare, Send, Users } from 'lucide-react'
import { useNavigate } from 'react-router'

import { ToggleGroup, ToggleGroupItem } from '@/components/animate-ui/components/radix/toggle-group'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatCard } from '@/components/shared/StatCard'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { usePacing } from '@/hooks/usePacing'
import { useProfile } from '@/hooks/useProfile'
import { useWorkspace } from '@/hooks/useWorkspace'
import { getErrorMessage } from '@/lib/api'
import { formatNumber, safePercent } from '@/lib/format'
import type { DashboardStats } from '@/lib/types'
import { AccountHealthCard } from './components/AccountHealthCard'
import { ActivityChart } from './components/ActivityChart'
import { QuickActions } from './components/QuickActions'
import { RecentCampaigns } from './components/RecentCampaigns'
import { SetupChecklist } from './components/SetupChecklist'
import { Sparkline } from './components/Sparkline'
import { RANGE_OPTIONS, useDashboardStats, useRecentCampaigns, useSetupStatus, type RangeDays } from './useDashboard'

function greeting(date = new Date()) {
  const h = date.getHours()
  if (h < 5) return 'Good evening'
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

/** % change between two numbers (null when there's no previous baseline). */
function change(current: number, previous: number): number | null {
  if (!previous) return null
  return round1(((current - previous) / previous) * 100)
}

/** One decimal, and no "-0.0". */
function round1(n: number) {
  const r = Math.round(n * 10) / 10
  return Object.is(r, -0) ? 0 : r
}

/** Previous-period values = (2×range) − (range). */
function previousPeriod(current: DashboardStats | undefined, doubled: DashboardStats | undefined) {
  if (!current || !doubled) return null
  return {
    sent: Math.max(doubled.sent - current.sent, 0),
    delivered: Math.max(doubled.delivered - current.delivered, 0),
    read: Math.max(doubled.read - current.read, 0),
    inbound: Math.max(doubled.inbound - current.inbound, 0),
  }
}

export default function DashboardPage() {
  const { workspace, workspaceId, whatsapp } = useWorkspace()
  const { data: profile } = useProfile()
  const [days, setDays] = useState<RangeDays>(14)

  const stats = useDashboardStats(days)
  const doubled = useDashboardStats(days * 2)
  const recent = useRecentCampaigns()
  const setup = useSetupStatus()
  const pacing = usePacing()
  const navigate = useNavigate()
  const pc = pacing.data

  const s = stats.data
  const loading = stats.isPending
  const prev = previousPeriod(s, doubled.data)

  const deliveryRate = safePercent(s?.delivered, s?.sent)
  const readRate = safePercent(s?.read, s?.delivered)
  const prevDeliveryRate = prev ? safePercent(prev.delivered, prev.sent) : 0
  const prevReadRate = prev ? safePercent(prev.read, prev.delivered) : 0
  const deltaLabel = `vs prev ${days}d`

  const firstName = (profile?.full_name ?? '').trim().split(/\s+/)[0]
  const today = useMemo(() => format(new Date(), 'EEEE, d MMMM'), [])

  const setupSignals =
    s && setup.data
      ? {
          connected: !!whatsapp.account,
          templates: setup.data.templates,
          contacts: s.contacts_total,
          campaigns: s.campaigns_total,
          hasInbound: setup.data.hasInbound,
        }
      : null

  return (
    <>
      <PageHeader
        eyebrow={<span className="font-medium">{today}</span>}
        title={`${greeting()}${firstName ? `, ${firstName}` : ''}`}
        description={`Here’s how ${workspace?.name ?? 'your workspace'} is doing on WhatsApp.`}
        actions={
          <ToggleGroup
            type="single"
            variant="outline"
            value={String(days)}
            onValueChange={(v: string) => v && setDays(Number(v) as RangeDays)}
            aria-label="Date range"
            className="w-full bg-card sm:w-auto max-sm:[&>*]:flex-1"
          >
            {RANGE_OPTIONS.map((d) => (
              <ToggleGroupItem key={d} value={String(d)} className="h-10 px-4 md:h-8" aria-label={`Last ${d} days`}>
                {d} days
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        }
      />

      <div className="flex flex-col gap-6">
        {setupSignals && workspaceId ? <SetupChecklist workspaceId={workspaceId} signals={setupSignals} /> : null}

        {stats.isError ? (
          <Alert variant="destructive" className="border-destructive/30 bg-destructive/5">
            <AlertTriangle />
            <AlertTitle>Couldn’t load your stats</AlertTitle>
            <AlertDescription className="flex flex-col items-start gap-2">
              {getErrorMessage(stats.error)}
              <Button size="sm" variant="outline" onClick={() => void stats.refetch()}>
                Try again
              </Button>
            </AlertDescription>
          </Alert>
        ) : null}

        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:gap-4 xl:grid-cols-3">
          <StatCard
            label="Contacts"
            value={s?.contacts_total}
            icon={Users}
            tone="primary"
            loading={loading}
            hint={
              s ? (
                <>
                  <span className="font-numeric">{formatNumber(s.contacts_opted_in)}</span> opted in ·{' '}
                  <span className="font-numeric">+{formatNumber(s.contacts_new)}</span> new
                </>
              ) : null
            }
          />
          <StatCard
            label="Messages sent"
            value={s?.sent}
            icon={Send}
            tone="info"
            loading={loading}
            delta={prev ? change(s?.sent ?? 0, prev.sent) : null}
            deltaLabel={deltaLabel}
            sparkline={<Sparkline data={s?.series} dataKey="sent" color="var(--chart-1)" />}
          />
          <StatCard
            label="Delivery rate"
            value={deliveryRate}
            format="percent"
            display={s && !s.sent ? <span className="font-numeric text-muted-foreground">—</span> : undefined}
            icon={CheckCheck}
            tone="success"
            loading={loading}
            delta={prev && prev.sent && s?.sent ? round1(deliveryRate - prevDeliveryRate) : null}
            deltaLabel={prev && prev.sent && s?.sent ? 'pts' : undefined}
            hint={s ? `${formatNumber(s.delivered)} of ${formatNumber(s.sent)} delivered` : null}
          />
          <StatCard
            label="Read rate"
            value={readRate}
            format="percent"
            display={s && !s.delivered ? <span className="font-numeric text-muted-foreground">—</span> : undefined}
            icon={Eye}
            tone="info"
            loading={loading}
            delta={prev && prev.delivered && s?.delivered ? round1(readRate - prevReadRate) : null}
            deltaLabel={prev && prev.delivered && s?.delivered ? 'pts' : undefined}
            hint={s ? `${formatNumber(s.read)} read` : null}
            sparkline={<Sparkline data={s?.series} dataKey="read" color="var(--chart-4)" />}
          />
          <StatCard
            label="Replies"
            value={s?.inbound}
            icon={MessageSquareReply}
            tone="highlight"
            loading={loading}
            delta={prev ? change(s?.inbound ?? 0, prev.inbound) : null}
            deltaLabel={deltaLabel}
            sparkline={<Sparkline data={s?.series} dataKey="inbound" color="var(--chart-3)" />}
          />
          <StatCard
            label="Open conversations"
            value={s?.open_conversations}
            icon={MessagesSquare}
            tone="primary"
            loading={loading}
            hint={
              s ? (
                <>
                  <span className="font-numeric">{formatNumber(s.unread_conversations)}</span> unread
                </>
              ) : null
            }
          />
          <StatCard
            label="Sent today"
            display={
              pc ? (
                <span className="font-numeric">
                  {formatNumber(pc.sent_today)} / {formatNumber(pc.effective_cap)}
                </span>
              ) : (
                <span className="font-numeric text-muted-foreground">—</span>
              )
            }
            icon={Send}
            tone="success"
            loading={pacing.isPending}
            hint={pc ? `${formatNumber(pc.remaining_today)} left today` : 'Daily send limit'}
            onClick={() => navigate('/settings?tab=sending')}
          />
        </div>

        <ActivityChart series={s?.series} loading={loading} days={days} />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="min-w-0 lg:col-span-2">
            <RecentCampaigns campaigns={recent.data} loading={recent.isPending} />
          </div>
          <div className="flex min-w-0 flex-col gap-6">
            <QuickActions />
            <AccountHealthCard />
          </div>
        </div>
      </div>
    </>
  )
}
