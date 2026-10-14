import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { AlertTriangle, CalendarClock, FileText, SearchX, Send, Users } from 'lucide-react'
import { toast } from 'sonner'

import { Tabs, TabsList, TabsTrigger } from '@/components/animate-ui/components/radix/tabs'
import { PlusIcon, useAnimatedIcon } from '@/components/animated-icons'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { EmptyState } from '@/components/shared/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'
import { SearchInput } from '@/components/shared/SearchInput'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { getErrorMessage } from '@/lib/api'
import { formatDateTime, formatNumber, formatRelative } from '@/lib/format'
import type { Campaign, CampaignStatus } from '@/lib/types'
import { cn } from '@/lib/utils'
import { campaignProgress, campaignRates, pct } from './campaignUtils'
import { CampaignActionsMenu } from './components/CampaignActionsMenu'
import { CampaignProgressBar } from './components/CampaignProgressBar'
import { PauseResumeButton } from './components/PauseResumeButton'
import { useCampaignList, useDeleteCampaign, type CampaignWithTemplate } from './useCampaigns'

const TABS: { value: string; label: string; statuses: CampaignStatus[] | null }[] = [
  { value: 'all', label: 'All', statuses: null },
  { value: 'drafts', label: 'Drafts', statuses: ['draft'] },
  { value: 'scheduled', label: 'Scheduled', statuses: ['scheduled'] },
  { value: 'sending', label: 'Sending', statuses: ['sending'] },
  { value: 'paused', label: 'Paused', statuses: ['paused'] },
  { value: 'completed', label: 'Completed', statuses: ['completed'] },
]

function timing(c: Campaign): { label: string; value: string | null } {
  if (c.status === 'scheduled') return { label: 'Scheduled', value: c.scheduled_at }
  if (c.status === 'draft') return { label: 'Edited', value: c.updated_at }
  if (c.status === 'completed' || c.status === 'cancelled' || c.status === 'failed')
    return { label: c.status === 'completed' ? 'Finished' : 'Stopped', value: c.completed_at ?? c.started_at }
  return { label: 'Started', value: c.started_at }
}

function templateName(c: CampaignWithTemplate) {
  return c.template_snapshot?.name ?? c.template?.name ?? null
}

function Rate({ value, hasBase }: { value: number; hasBase: boolean }) {
  return <span className="font-numeric">{pct(value, hasBase)}</span>
}

function CampaignsTable({ rows, onOpen, onDelete }: { rows: CampaignWithTemplate[]; onOpen: (c: Campaign) => void; onDelete: (c: Campaign) => void }) {
  return (
    <div className="hidden overflow-hidden rounded-xl border bg-card shadow-xs lg:block">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-[28%] pl-4">Campaign</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>When</TableHead>
            <TableHead className="text-right">Recipients</TableHead>
            <TableHead className="w-[16%]">Progress</TableHead>
            <TableHead className="text-right">Delivered</TableHead>
            <TableHead className="text-right">Read</TableHead>
            <TableHead className="text-right">Replied</TableHead>
            <TableHead className="text-right">Failed</TableHead>
            <TableHead className="w-12 pr-4">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((c) => {
            const t = timing(c)
            const rates = campaignRates(c)
            const hasBase = c.total_recipients > 0
            return (
              <TableRow key={c.id} className="cursor-pointer" onClick={() => onOpen(c)}>
                <TableCell className="max-w-0 pl-4">
                  <Link
                    to={c.status === 'draft' ? `/campaigns/${c.id}/edit` : `/campaigns/${c.id}`}
                    onClick={(e) => e.stopPropagation()}
                    className="block truncate font-medium hover:underline focus-visible:underline focus-visible:outline-none"
                  >
                    {c.name}
                  </Link>
                  <span className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                    <FileText className="size-3 shrink-0" aria-hidden />
                    <span className="truncate font-mono">{templateName(c) ?? 'No template'}</span>
                  </span>
                </TableCell>
                <TableCell>
                  <StatusBadge kind="campaign" status={c.status} size="sm" />
                </TableCell>
                <TableCell className="text-xs whitespace-nowrap text-muted-foreground" title={formatDateTime(t.value)}>
                  {t.label} {formatRelative(t.value)}
                </TableCell>
                <TableCell className="text-right font-numeric">{c.status === 'draft' ? '—' : formatNumber(c.total_recipients)}</TableCell>
                <TableCell>
                  {c.status === 'draft' ? (
                    <span className="text-xs text-muted-foreground">Not launched</span>
                  ) : (
                    <div className="flex items-center gap-2">
                      <CampaignProgressBar counters={c} status={c.status} className="flex-1" />
                      <span className="w-9 text-right font-numeric text-xs text-muted-foreground">{Math.round(campaignProgress(c))}%</span>
                    </div>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <Rate value={rates.delivered} hasBase={hasBase} />
                </TableCell>
                <TableCell className="text-right">
                  <Rate value={rates.read} hasBase={hasBase} />
                </TableCell>
                <TableCell className="text-right">
                  <Rate value={rates.replied} hasBase={hasBase} />
                </TableCell>
                <TableCell className={cn('text-right font-numeric', c.failed_count > 0 && 'text-destructive')}>{formatNumber(c.failed_count)}</TableCell>
                <TableCell className="pr-4" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center justify-end gap-1">
                    <PauseResumeButton campaign={c} compact />
                    <CampaignActionsMenu campaign={c} onDelete={onDelete} />
                  </div>
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}

function CampaignCards({ rows, onDelete }: { rows: CampaignWithTemplate[]; onDelete: (c: Campaign) => void }) {
  return (
    <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:hidden">
      {rows.map((c) => {
        const t = timing(c)
        const rates = campaignRates(c)
        const hasBase = c.total_recipients > 0
        return (
          <li key={c.id} className="relative rounded-xl border bg-card p-4 shadow-xs transition-colors focus-within:border-primary/40 hover:border-primary/30">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <Link
                  to={c.status === 'draft' ? `/campaigns/${c.id}/edit` : `/campaigns/${c.id}`}
                  className="block truncate font-medium after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
                >
                  {c.name}
                </Link>
                <p className="truncate font-mono text-xs text-muted-foreground">{templateName(c) ?? 'No template'}</p>
              </div>
              <div className="relative z-10 -mt-1 -mr-1.5 flex items-center gap-1">
                <StatusBadge kind="campaign" status={c.status} size="sm" />
                <PauseResumeButton campaign={c} compact />
                <CampaignActionsMenu campaign={c} onDelete={onDelete} />
              </div>
            </div>
            <p className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <CalendarClock className="size-3.5" aria-hidden /> {t.label} {formatRelative(t.value)}
              </span>
              {c.status !== 'draft' ? (
                <span className="inline-flex items-center gap-1">
                  <Users className="size-3.5" aria-hidden /> <span className="font-numeric">{formatNumber(c.total_recipients)}</span>
                </span>
              ) : null}
            </p>
            {c.status !== 'draft' ? (
              <>
                <CampaignProgressBar counters={c} status={c.status} className="mt-3" />
                <dl className="mt-3 grid grid-cols-4 gap-2 text-center">
                  {[
                    { label: 'Delivered', value: pct(rates.delivered, hasBase, 0) },
                    { label: 'Read', value: pct(rates.read, hasBase, 0) },
                    { label: 'Replied', value: pct(rates.replied, hasBase, 0) },
                    { label: 'Failed', value: formatNumber(c.failed_count), danger: c.failed_count > 0 },
                  ].map((m) => (
                    <div key={m.label} className="rounded-md bg-muted/50 px-1 py-1.5">
                      <dt className="text-[10px] text-muted-foreground uppercase">{m.label}</dt>
                      <dd className={cn('font-numeric text-sm font-medium', m.danger && 'text-destructive')}>{m.value}</dd>
                    </div>
                  ))}
                </dl>
              </>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}

function ListSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="flex items-center gap-4 rounded-xl border bg-card p-4">
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-3 w-32" />
          </div>
          <Skeleton className="hidden h-2 w-40 rounded-full sm:block" />
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
      ))}
    </div>
  )
}

export default function CampaignsPage() {
  const navigate = useNavigate()
  const icon = useAnimatedIcon()
  const [params, setParams] = useSearchParams()
  const tab = TABS.some((t) => t.value === params.get('tab')) ? params.get('tab')! : 'all'
  const [search, setSearch] = useState('')
  const [toDelete, setToDelete] = useState<Campaign | null>(null)
  const list = useCampaignList()
  const remove = useDeleteCampaign()

  const all = useMemo(() => list.data ?? [], [list.data])
  const counts = useMemo(() => {
    const out: Record<string, number> = {}
    for (const t of TABS) out[t.value] = t.statuses ? all.filter((c) => t.statuses!.includes(c.status)).length : all.length
    return out
  }, [all])
  const rows = useMemo(() => {
    const statuses = TABS.find((t) => t.value === tab)?.statuses
    const q = search.trim().toLowerCase()
    return all.filter(
      (c) =>
        (!statuses || statuses.includes(c.status)) &&
        (!q || c.name.toLowerCase().includes(q) || (templateName(c) ?? '').toLowerCase().includes(q)),
    )
  }, [all, tab, search])

  const setTab = (value: string) => {
    const next = new URLSearchParams(params)
    if (value === 'all') next.delete('tab')
    else next.set('tab', value)
    setParams(next, { replace: true })
  }
  const open = (c: Campaign) => navigate(c.status === 'draft' ? `/campaigns/${c.id}/edit` : `/campaigns/${c.id}`)

  return (
    <>
      <PageHeader
        title="Campaigns"
        description="Broadcast approved templates to your audience and track every delivery."
        actions={
          <Button asChild {...icon.handlers}>
            <Link to="/campaigns/new">
              <PlusIcon ref={icon.ref} size={16} className="flex items-center" /> New campaign
            </Link>
          </Button>
        }
      />

      {list.isError ? (
        <Alert variant="destructive" className="border-destructive/30 bg-destructive/5">
          <AlertTriangle />
          <AlertTitle>Couldn’t load campaigns</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-2">
            {getErrorMessage(list.error)}
            <Button size="sm" variant="outline" onClick={() => void list.refetch()}>
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : !list.isPending && all.length === 0 ? (
        <EmptyState
          icon={Send}
          size="lg"
          title="Launch your first campaign"
          description="Pick an approved template, personalise it with contact data, choose your audience and send now or schedule for later."
          action={
            <Button asChild>
              <Link to="/campaigns/new">New campaign</Link>
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <Tabs value={tab} onValueChange={setTab}>
              <div className="-mx-4 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
                <TabsList className="h-11 w-max rounded-xl p-1 md:h-10">
                  {TABS.map((t) => (
                    <TabsTrigger key={t.value} value={t.value} className="h-full gap-1.5 rounded-lg px-3">
                      {t.label}
                      <span className="rounded-full bg-muted-foreground/10 px-1.5 font-numeric text-[11px]">{list.isPending ? '·' : counts[t.value]}</span>
                    </TabsTrigger>
                  ))}
                </TabsList>
              </div>
            </Tabs>
            <SearchInput value={search} onSearch={setSearch} placeholder="Search campaigns…" className="w-full md:max-w-xs" aria-label="Search campaigns" />
          </div>

          {list.isPending ? (
            <ListSkeleton />
          ) : rows.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title={search ? 'No campaigns match your search' : `No ${TABS.find((t) => t.value === tab)?.label.toLowerCase()} campaigns`}
              description={search ? 'Try another name or template.' : 'Campaigns in this state will show up here.'}
              action={
                search ? (
                  <Button variant="outline" onClick={() => setSearch('')}>
                    Clear search
                  </Button>
                ) : null
              }
            />
          ) : (
            <>
              <CampaignsTable rows={rows} onOpen={open} onDelete={setToDelete} />
              <CampaignCards rows={rows} onDelete={setToDelete} />
            </>
          )}
        </div>
      )}

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={`Delete “${toDelete?.name ?? ''}”?`}
        description={
          toDelete?.status === 'scheduled'
            ? 'This scheduled campaign will not be sent, and its recipients and stats are removed. This can’t be undone.'
            : 'The campaign, its recipients and delivery stats are removed permanently. Messages already sent stay in the inbox.'
        }
        confirmLabel="Delete campaign"
        onConfirm={async () => {
          if (!toDelete) return
          await remove.mutateAsync(toDelete.id)
          toast.success('Campaign deleted')
          setToDelete(null)
        }}
      />
    </>
  )
}
