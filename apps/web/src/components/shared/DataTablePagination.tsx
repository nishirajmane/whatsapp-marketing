import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

export type DataTablePaginationProps = {
  /** 1-based page */
  page: number
  pageSize: number
  /** total rows (from `{ count: 'exact' }`) */
  total: number
  onPageChange: (page: number) => void
  onPageSizeChange?: (size: number) => void
  pageSizeOptions?: number[]
  /** e.g. "contacts" → "1–25 of 340 contacts" */
  itemLabel?: string
  /** show "x selected" on the left */
  selectedCount?: number
  isFetching?: boolean
  className?: string
}

/**
 * Footer pagination for tables and card lists (server-side pagination).
 * Use with `.range((page-1)*pageSize, page*pageSize-1)` and `{ count: 'exact' }`.
 */
export function DataTablePagination({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50, 100],
  itemLabel,
  selectedCount,
  isFetching,
  className,
}: DataTablePaginationProps) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)
  const canPrev = page > 1
  const canNext = page < pageCount

  return (
    <div
      className={cn(
        'flex flex-col-reverse items-center justify-between gap-3 py-3 text-sm text-muted-foreground sm:flex-row',
        isFetching && 'opacity-70',
        className,
      )}
    >
      <div className="flex items-center gap-3">
        {selectedCount ? (
          <span className="font-medium text-foreground">{formatNumber(selectedCount)} selected ·</span>
        ) : null}
        <span className="font-numeric text-xs sm:text-sm">
          {formatNumber(from)}–{formatNumber(to)} of {formatNumber(total)}
          {itemLabel ? ` ${itemLabel}` : ''}
        </span>
      </div>

      <div className="flex items-center gap-2 sm:gap-4">
        {onPageSizeChange ? (
          <div className="hidden items-center gap-2 sm:flex">
            <span className="text-xs">Rows</span>
            <Select value={String(pageSize)} onValueChange={(v) => onPageSizeChange(Number(v))}>
              <SelectTrigger size="sm" className="w-[70px]" aria-label="Rows per page">
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="end">
                {pageSizeOptions.map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    {n}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}
        <span className="font-numeric text-xs whitespace-nowrap">
          Page {page} / {pageCount}
        </span>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon-sm" className="hidden sm:inline-flex" disabled={!canPrev} onClick={() => onPageChange(1)} aria-label="First page">
            <ChevronsLeft />
          </Button>
          <Button variant="outline" size="icon-sm" disabled={!canPrev} onClick={() => onPageChange(page - 1)} aria-label="Previous page">
            <ChevronLeft />
          </Button>
          <Button variant="outline" size="icon-sm" disabled={!canNext} onClick={() => onPageChange(page + 1)} aria-label="Next page">
            <ChevronRight />
          </Button>
          <Button variant="outline" size="icon-sm" className="hidden sm:inline-flex" disabled={!canNext} onClick={() => onPageChange(pageCount)} aria-label="Last page">
            <ChevronsRight />
          </Button>
        </div>
      </div>
    </div>
  )
}
