import type { ComponentProps, KeyboardEvent, MouseEvent } from 'react'
import { ArrowDown, ArrowUp, ChevronsUpDown, Eye, MoreHorizontal, Pencil, Trash2 } from 'lucide-react'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/animate-ui/components/radix/dropdown-menu'
import { ContactAvatar } from '@/components/shared/ContactAvatar'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { TagBadge } from '@/components/shared/TagBadge'
import { Button } from '@/components/ui/button'
import { Checkbox as BaseCheckbox } from '@/components/ui/checkbox'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useTags } from '@/hooks/useTags'
import { SOURCE_LABELS } from '@/lib/contacts'
import { formatDate, formatDateTime, formatRelative } from '@/lib/format'
import { formatPhone } from '@/lib/phone'
import type { Tag } from '@/lib/types'
import { cn } from '@/lib/utils'
import type { ContactRow, ContactSort } from '../useContacts'

type Props = {
  rows: ContactRow[]
  loading: boolean
  selected: Set<string>
  onToggle: (id: string) => void
  onTogglePage: (select: boolean) => void
  onOpen: (id: string) => void
  onEdit: (row: ContactRow) => void
  onDelete: (row: ContactRow) => void
  sort: ContactSort
  ascending: boolean
  onSort: (sort: ContactSort) => void
}

function RowTags({ ids, byId, max = 2 }: { ids: { tag_id: string }[]; byId: Map<string, Tag>; max?: number }) {
  const tags = ids.map((t) => byId.get(t.tag_id)).filter((t): t is Tag => !!t)
  if (!tags.length) return <span className="text-muted-foreground">—</span>
  return (
    <span className="flex min-w-0 items-center gap-1">
      {tags.slice(0, max).map((t) => (
        <TagBadge key={t.id} name={t.name} color={t.color} size="sm" className="max-w-28 min-w-0 shrink" />
      ))}
      {tags.length > max ? (
        <span className="shrink-0 text-[11px] font-medium text-muted-foreground" title={tags.slice(max).map((t) => t.name).join(', ')}>
          +{tags.length - max}
        </span>
      ) : null}
    </span>
  )
}

function RowMenu({ row, onOpen, onEdit, onDelete }: { row: ContactRow } & Pick<Props, 'onOpen' | 'onEdit' | 'onDelete'>) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${row.name || formatPhone(row.phone)}`} onClick={(e) => e.stopPropagation()}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuItem onSelect={() => onOpen(row.id)}>
          <Eye /> View details
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onEdit(row)}>
          <Pencil /> Edit
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onDelete(row)}>
          <Trash2 /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function SortHead({ label, column, sort, ascending, onSort, className }: { label: string; column: ContactSort } & Pick<Props, 'sort' | 'ascending' | 'onSort'> & { className?: string }) {
  const active = sort === column
  const Icon = !active ? ChevronsUpDown : ascending ? ArrowUp : ArrowDown
  return (
    <TableHead className={className} aria-sort={active ? (ascending ? 'ascending' : 'descending') : 'none'}>
      <button
        type="button"
        onClick={() => onSort(column)}
        className={cn('-mx-1.5 inline-flex items-center gap-1 rounded-md px-1.5 py-1 hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none', active && 'text-foreground')}
      >
        {label}
        <Icon className={cn('size-3.5', !active && 'opacity-50')} aria-hidden />
      </button>
    </TableHead>
  )
}

/** shadcn checkbox with explicit Radix state styling (checked + indeterminate). */
function Checkbox(props: ComponentProps<typeof BaseCheckbox>) {
  return (
    <BaseCheckbox
      {...props}
      className={cn(
        'size-[18px] data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-primary-foreground',
        props.className,
      )}
    />
  )
}

const stop = (e: MouseEvent) => e.stopPropagation()
const onRowKey = (e: KeyboardEvent, open: () => void) => {
  if (e.key === 'Enter' && e.target === e.currentTarget) {
    e.preventDefault()
    open()
  }
}

export function ContactsList(props: Props) {
  const { rows, loading, selected, onToggle, onTogglePage, onOpen, sort, ascending, onSort } = props
  const { byId } = useTags()
  const pageSelected = rows.length > 0 && rows.every((r) => selected.has(r.id))
  const someSelected = rows.some((r) => selected.has(r.id))

  return (
    <>
      {/* desktop table */}
      <div className="hidden overflow-hidden rounded-xl border bg-card shadow-xs md:block">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="w-10 pl-4">
                <Checkbox
                  checked={pageSelected ? true : someSelected ? 'indeterminate' : false}
                  onCheckedChange={(v) => onTogglePage(v === true)}
                  aria-label="Select all contacts on this page"
                  disabled={!rows.length}
                />
              </TableHead>
              <SortHead label="Contact" column="name" sort={sort} ascending={ascending} onSort={onSort} />
              <TableHead className="hidden lg:table-cell">Email</TableHead>
              <TableHead>Tags</TableHead>
              <TableHead>Opt-in</TableHead>
              <TableHead className="hidden xl:table-cell">Source</TableHead>
              <SortHead label="Last message" column="last_message_at" sort={sort} ascending={ascending} onSort={onSort} className="hidden lg:table-cell" />
              <SortHead label="Added" column="created_at" sort={sort} ascending={ascending} onSort={onSort} />
              <TableHead className="w-12 pr-4">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading
              ? Array.from({ length: 8 }, (_, i) => (
                  <TableRow key={i}>
                    <TableCell className="pl-4">
                      <Skeleton className="size-4 rounded" />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Skeleton className="size-8 rounded-full" />
                        <div className="space-y-1.5">
                          <Skeleton className="h-3.5 w-28" />
                          <Skeleton className="h-3 w-24" />
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      <Skeleton className="h-3.5 w-32" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-5 w-16 rounded-md" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-5 w-20 rounded-full" />
                    </TableCell>
                    <TableCell className="hidden xl:table-cell">
                      <Skeleton className="h-3.5 w-12" />
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      <Skeleton className="h-3.5 w-14" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-3.5 w-14" />
                    </TableCell>
                    <TableCell className="pr-4" />
                  </TableRow>
                ))
              : rows.map((r) => {
                  const isSel = selected.has(r.id)
                  return (
                    <TableRow
                      key={r.id}
                      data-state={isSel ? 'selected' : undefined}
                      tabIndex={0}
                      onClick={() => onOpen(r.id)}
                      onKeyDown={(e) => onRowKey(e, () => onOpen(r.id))}
                      className="cursor-pointer focus-visible:bg-accent/60 focus-visible:outline-none"
                      aria-label={`${r.name || formatPhone(r.phone)} — open details`}
                    >
                      <TableCell className="pl-4" onClick={stop}>
                        <Checkbox checked={isSel} onCheckedChange={() => onToggle(r.id)} aria-label={`Select ${r.name || formatPhone(r.phone)}`} />
                      </TableCell>
                      <TableCell className="max-w-64">
                        <div className="flex min-w-0 items-center gap-3">
                          <ContactAvatar name={r.name} phone={r.phone} seed={r.id} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate font-medium">{r.name || <span className="text-muted-foreground">Unnamed</span>}</p>
                            <p className="truncate font-numeric text-xs text-muted-foreground">{formatPhone(r.phone)}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden max-w-52 truncate text-muted-foreground lg:table-cell">{r.email || '—'}</TableCell>
                      <TableCell className="max-w-56">
                        <RowTags ids={r.tags} byId={byId} />
                      </TableCell>
                      <TableCell>
                        <StatusBadge kind="optIn" status={r.opt_in_status} size="sm" />
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground xl:table-cell">{SOURCE_LABELS[r.source] ?? r.source}</TableCell>
                      <TableCell className="hidden font-numeric text-xs text-muted-foreground lg:table-cell" title={formatDateTime(r.last_message_at)}>
                        {r.last_message_at ? formatRelative(r.last_message_at) : '—'}
                      </TableCell>
                      <TableCell className="font-numeric text-xs text-muted-foreground" title={formatDateTime(r.created_at)}>
                        {formatDate(r.created_at)}
                      </TableCell>
                      <TableCell className="pr-4 text-right" onClick={stop}>
                        <RowMenu row={r} {...props} />
                      </TableCell>
                    </TableRow>
                  )
                })}
          </TableBody>
        </Table>
      </div>

      {/* mobile cards */}
      <div className="space-y-2 md:hidden">
        {rows.length ? (
          <label className="flex min-h-11 items-center gap-3 px-1 text-sm text-muted-foreground">
            <Checkbox
              checked={pageSelected ? true : someSelected ? 'indeterminate' : false}
              onCheckedChange={(v) => onTogglePage(v === true)}
              aria-label="Select all contacts on this page"
            />
            Select page
          </label>
        ) : null}
        {loading
          ? Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-[5.5rem] w-full rounded-xl" />)
          : rows.map((r) => {
              const isSel = selected.has(r.id)
              return (
                <div
                  key={r.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpen(r.id)}
                  onKeyDown={(e) => onRowKey(e, () => onOpen(r.id))}
                  className={cn(
                    'flex items-start gap-3 rounded-xl border bg-card p-3 shadow-xs transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:bg-accent/60',
                    isSel && 'border-primary/40 bg-primary/5',
                  )}
                >
                  <div onClick={stop} className="-m-2 flex p-2">
                    <Checkbox checked={isSel} onCheckedChange={() => onToggle(r.id)} aria-label={`Select ${r.name || formatPhone(r.phone)}`} className="mt-3" />
                  </div>
                  <ContactAvatar name={r.name} phone={r.phone} seed={r.id} size="md" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-start gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{r.name || 'Unnamed'}</p>
                        <p className="truncate font-numeric text-xs text-muted-foreground">{formatPhone(r.phone)}</p>
                      </div>
                      <div onClick={stop}>
                        <RowMenu row={r} {...props} />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge kind="optIn" status={r.opt_in_status} size="sm" />
                      <RowTags ids={r.tags} byId={byId} max={2} />
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Added {formatDate(r.created_at)}
                      {r.last_message_at ? ` · last message ${formatRelative(r.last_message_at)}` : ''}
                    </p>
                  </div>
                </div>
              )
            })}
      </div>
    </>
  )
}
