import { useState } from 'react'
import { AlertCircle, Download, MessageSquareReply, Users } from 'lucide-react'
import { toast } from 'sonner'

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/animate-ui/components/radix/tooltip'
import { ContactAvatar } from '@/components/shared/ContactAvatar'
import { DataTablePagination } from '@/components/shared/DataTablePagination'
import { EmptyState } from '@/components/shared/EmptyState'
import { SearchInput } from '@/components/shared/SearchInput'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useWorkspaceId } from '@/hooks/useWorkspace'
import { getErrorMessage } from '@/lib/api'
import { formatChatListTime, formatDateTime, plural } from '@/lib/format'
import { formatPhone } from '@/lib/phone'
import type { Campaign } from '@/lib/types'
import { exportRecipientsCsv, useRecipients, type RecipientFilter, type RecipientRow } from '../../useRecipients'

const STATUS_OPTIONS: { value: RecipientFilter['status']; label: string }[] = [
  { value: 'all', label: 'All statuses' },
  { value: 'queued', label: 'Queued' },
  { value: 'sending', label: 'Sending' },
  { value: 'sent', label: 'Sent' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'read', label: 'Read' },
  { value: 'replied', label: 'Replied' },
  { value: 'failed', label: 'Failed' },
  { value: 'skipped', label: 'Skipped' },
]

function Time({ value }: { value: string | null }) {
  if (!value) return <span className="text-muted-foreground/60">—</span>
  return (
    <span className="font-numeric whitespace-nowrap" title={formatDateTime(value)}>
      {formatChatListTime(value)}
    </span>
  )
}

function ErrorInfo({ r }: { r: RecipientRow }) {
  if (!r.error_message && !r.error_code) return <span className="text-muted-foreground/60">—</span>
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" className="flex max-w-56 items-center gap-1.5 rounded-sm text-left text-xs text-destructive outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <AlertCircle className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">{r.error_message ?? `Error ${r.error_code}`}</span>
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">
        {r.error_code ? <span className="font-mono">#{r.error_code} </span> : null}
        {r.error_message}
      </TooltipContent>
    </Tooltip>
  )
}

const displayName = (r: RecipientRow) => r.contact?.name || formatPhone(r.phone)

export function RecipientsTable({ campaign }: { campaign: Campaign }) {
  const ws = useWorkspaceId()
  const [filter, setFilter] = useState<RecipientFilter>({ page: 1, pageSize: 50, status: 'all', search: '' })
  const [exporting, setExporting] = useState(false)
  const live = campaign.status === 'sending'
  const q = useRecipients(campaign.id, filter, { live })
  const rows = q.data?.rows ?? []
  const total = q.data?.total ?? 0

  const exportCsv = async () => {
    setExporting(true)
    try {
      const slug = campaign.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'campaign'
      const n = await exportRecipientsCsv(ws, campaign.id, `${slug}-recipients.csv`)
      toast.success(`Exported ${plural(n, 'recipient')}`)
    } catch (err) {
      toast.error('Export failed', { description: getErrorMessage(err) })
    } finally {
      setExporting(false)
    }
  }

  return (
    <section className="rounded-xl border bg-card shadow-xs" aria-labelledby="recipients-title">
      <div className="flex flex-col gap-3 border-b px-4 py-4 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 id="recipients-title" className="text-base font-semibold tracking-tight">
            Recipients
          </h2>
          <p className="text-sm text-muted-foreground">
            {live ? 'Refreshing every 5 seconds while sending.' : 'Delivery status for every contact in this campaign.'}
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <SearchInput
            value={filter.search}
            onSearch={(search) => setFilter((f) => ({ ...f, search, page: 1 }))}
            placeholder="Search name or phone…"
            className="w-full sm:w-56"
            aria-label="Search recipients"
          />
          <div className="flex gap-2">
            <Select value={filter.status} onValueChange={(v) => setFilter((f) => ({ ...f, status: v as RecipientFilter['status'], page: 1 }))}>
              <SelectTrigger className="w-full sm:w-40" aria-label="Filter by status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={() => void exportCsv()} disabled={exporting || campaign.total_recipients === 0} className="shrink-0">
              {exporting ? <Spinner /> : <Download />}
              <span className="max-sm:sr-only">Export CSV</span>
            </Button>
          </div>
        </div>
      </div>

      {q.isPending ? (
        <div className="space-y-px p-2">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex items-center gap-3 px-3 py-3">
              <Skeleton className="size-8 rounded-full" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3.5 w-32" />
                <Skeleton className="h-3 w-24" />
              </div>
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
          ))}
        </div>
      ) : q.isError && !q.data ? (
        <EmptyState
          variant="plain"
          size="sm"
          icon={AlertCircle}
          title="Couldn’t load recipients"
          description={getErrorMessage(q.error)}
          action={
            <Button size="sm" variant="outline" onClick={() => void q.refetch()}>
              Try again
            </Button>
          }
        />
      ) : rows.length === 0 ? (
        <EmptyState
          variant="plain"
          size="sm"
          icon={Users}
          title={filter.search || filter.status !== 'all' ? 'No recipients match' : campaign.status === 'scheduled' ? 'Recipients are prepared' : 'No recipients yet'}
          description={
            filter.search || filter.status !== 'all'
              ? 'Try a different search or status.'
              : 'Recipients appear here once the campaign is launched.'
          }
        />
      ) : (
        <>
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-5">Contact</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Sent</TableHead>
                  <TableHead>Delivered</TableHead>
                  <TableHead>Read</TableHead>
                  <TableHead>Replied</TableHead>
                  <TableHead className="pr-5">Error</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="max-w-0 pl-5">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <ContactAvatar name={r.contact?.name} phone={r.phone} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{displayName(r)}</p>
                          {r.contact?.name ? <p className="truncate font-numeric text-xs text-muted-foreground">{formatPhone(r.phone)}</p> : null}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusBadge kind="recipient" status={r.status} size="sm" />
                    </TableCell>
                    <TableCell className="text-xs">
                      <Time value={r.sent_at} />
                    </TableCell>
                    <TableCell className="text-xs">
                      <Time value={r.delivered_at} />
                    </TableCell>
                    <TableCell className="text-xs">
                      <Time value={r.read_at} />
                    </TableCell>
                    <TableCell className="text-xs">
                      {r.replied_at ? (
                        <span className="inline-flex items-center gap-1 text-highlight-foreground dark:text-highlight" title={formatDateTime(r.replied_at)}>
                          <MessageSquareReply className="size-3.5" aria-hidden />
                          <span className="font-numeric">{formatChatListTime(r.replied_at)}</span>
                        </span>
                      ) : (
                        <span className="text-muted-foreground/60">—</span>
                      )}
                    </TableCell>
                    <TableCell className="pr-5">
                      <ErrorInfo r={r} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <ul className="divide-y md:hidden">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-col gap-2 px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <ContactAvatar name={r.contact?.name} phone={r.phone} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{displayName(r)}</p>
                    {r.contact?.name ? <p className="truncate font-numeric text-xs text-muted-foreground">{formatPhone(r.phone)}</p> : null}
                  </div>
                  <StatusBadge kind="recipient" status={r.status} size="sm" />
                </div>
                <dl className="grid grid-cols-4 gap-1 text-[11px]">
                  {[
                    { label: 'Sent', v: r.sent_at },
                    { label: 'Delivered', v: r.delivered_at },
                    { label: 'Read', v: r.read_at },
                    { label: 'Replied', v: r.replied_at },
                  ].map((x) => (
                    <div key={x.label} className="min-w-0">
                      <dt className="text-muted-foreground">{x.label}</dt>
                      <dd className="truncate">
                        <Time value={x.v} />
                      </dd>
                    </div>
                  ))}
                </dl>
                {r.error_message || r.error_code ? (
                  <p className="flex items-start gap-1.5 rounded-md bg-destructive/8 px-2 py-1.5 text-xs text-destructive">
                    <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden />
                    <span>
                      {r.error_code ? <span className="font-mono">#{r.error_code} </span> : null}
                      {r.error_message}
                    </span>
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      )}

      {total > 0 ? (
        <div className="border-t px-4 py-3 sm:px-5">
          <DataTablePagination
            page={filter.page}
            pageSize={filter.pageSize}
            total={total}
            onPageChange={(page) => setFilter((f) => ({ ...f, page }))}
            itemLabel="recipients"
            isFetching={q.isFetching}
          />
        </div>
      ) : null}
    </section>
  )
}
