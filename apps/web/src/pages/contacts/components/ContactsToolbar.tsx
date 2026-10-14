import { ArrowDownWideNarrow, ArrowUpNarrowWide, ListFilter, Tags, X } from 'lucide-react'

import { SearchInput } from '@/components/shared/SearchInput'
import { TagBadge } from '@/components/shared/TagBadge'
import { TagPicker } from '@/components/shared/TagPicker'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useTags } from '@/hooks/useTags'
import { OPT_IN_OPTIONS, SOURCE_LABELS } from '@/lib/contacts'
import type { ContactSource, OptInStatus } from '@/lib/types'
import { cn } from '@/lib/utils'
import { hasActiveFilters, type ContactFilters, type ContactSort } from '../useContacts'

const SORTS: { value: ContactSort; label: string }[] = [
  { value: 'created_at', label: 'Date added' },
  { value: 'name', label: 'Name' },
  { value: 'last_message_at', label: 'Last message' },
]

type Props = {
  filters: ContactFilters
  onFiltersChange: (f: ContactFilters) => void
  sort: ContactSort
  ascending: boolean
  onSortChange: (sort: ContactSort, ascending: boolean) => void
}

export function ContactsToolbar({ filters, onFiltersChange, sort, ascending, onSortChange }: Props) {
  const { tags, byId } = useTags()
  const set = (patch: Partial<ContactFilters>) => onFiltersChange({ ...filters, ...patch })
  const active = hasActiveFilters(filters)

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <SearchInput
          value={filters.search}
          onSearch={(search) => set({ search })}
          placeholder="Search name, phone or email…"
          aria-label="Search contacts"
          className="lg:max-w-sm"
        />
        <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] lg:mx-0 lg:flex-1 lg:px-0 [&::-webkit-scrollbar]:hidden">
          <TagPicker
            allowCreate={false}
            selected={filters.tagIds}
            onToggle={(tag, was) => set({ tagIds: was ? filters.tagIds.filter((t) => t !== tag.id) : [...filters.tagIds, tag.id] })}
            placeholder="Filter by tag…"
            trigger={
              <Button variant="outline" className={cn('shrink-0', filters.tagIds.length && 'border-primary/40 bg-primary/5')} disabled={!tags.length}>
                <Tags />
                {filters.tagIds.length ? `Tags · ${filters.tagIds.length}` : 'Tags'}
              </Button>
            }
          />
          <Select value={filters.optIn} onValueChange={(v) => set({ optIn: v as OptInStatus | 'all' })}>
            <SelectTrigger className={cn('w-auto shrink-0 gap-2', filters.optIn !== 'all' && 'border-primary/40 bg-primary/5')} aria-label="Filter by opt-in status">
              <ListFilter className="text-muted-foreground" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Any status</SelectItem>
              {OPT_IN_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filters.source} onValueChange={(v) => set({ source: v as ContactSource | 'all' })}>
            <SelectTrigger className={cn('w-auto shrink-0', filters.source !== 'all' && 'border-primary/40 bg-primary/5')} aria-label="Filter by source">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Any source</SelectItem>
              {Object.entries(SOURCE_LABELS).map(([v, label]) => (
                <SelectItem key={v} value={v}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {active ? (
            <Button variant="ghost" className="shrink-0 text-muted-foreground" onClick={() => onFiltersChange({ search: '', tagIds: [], optIn: 'all', source: 'all' })}>
              <X /> Clear
            </Button>
          ) : null}
          <div className="ml-auto flex shrink-0 items-center gap-1 pl-2">
            <Select value={sort} onValueChange={(v) => onSortChange(v as ContactSort, v === 'name')}>
              <SelectTrigger className="w-auto shrink-0" aria-label="Sort by">
                <span className="text-muted-foreground max-sm:hidden">Sort:</span>
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="end">
                {SORTS.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="icon"
              onClick={() => onSortChange(sort, !ascending)}
              aria-label={ascending ? 'Sorted ascending — switch to descending' : 'Sorted descending — switch to ascending'}
            >
              {ascending ? <ArrowUpNarrowWide /> : <ArrowDownWideNarrow />}
            </Button>
          </div>
        </div>
      </div>
      {filters.tagIds.length ? (
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <span>Has any of:</span>
          {filters.tagIds.map((id) => {
            const t = byId.get(id)
            return t ? (
              <TagBadge key={id} size="sm" name={t.name} color={t.color} onRemove={() => set({ tagIds: filters.tagIds.filter((x) => x !== id) })} />
            ) : null
          })}
        </div>
      ) : null}
    </div>
  )
}

