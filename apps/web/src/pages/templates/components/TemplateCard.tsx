import { AlertCircle, Eye, Image as ImageIcon, Languages, MoreHorizontal, Rocket, Trash2 } from 'lucide-react'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/animate-ui/components/radix/dropdown-menu'
import { getStatusDef, StatusBadge } from '@/components/shared/StatusBadge'
import { WhatsAppPreview } from '@/components/shared/WhatsAppPreview'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { formatRelative } from '@/lib/format'
import type { Template } from '@/lib/types'
import { cn } from '@/lib/utils'
import { CATEGORY_INFO, languageLabel } from '../useTemplates'

export function TemplateCard({
  template,
  onOpen,
  onUse,
  onDelete,
  canDelete,
  headerThumbUrl,
}: {
  template: Template
  onOpen: () => void
  onUse: () => void
  onDelete: () => void
  canDelete: boolean
  /** Library image for an IMAGE header (matched by Meta handle); null if unknown. */
  headerThumbUrl?: string | null
}) {
  const approved = template.status === 'APPROVED'
  const imageHeader = (template.components ?? []).some((c) => c.type === 'HEADER' && c.format === 'IMAGE')
  return (
    <article className="group relative flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card shadow-xs transition-[box-shadow,border-color] focus-within:border-primary/40 hover:border-primary/30 hover:shadow-md">
      <button
        type="button"
        onClick={onOpen}
        className="relative block h-56 overflow-hidden text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
        aria-label={`View template ${template.name}`}
      >
        <WhatsAppPreview components={template.components} headerMediaUrl={headerThumbUrl ?? null} frame={false} className="pointer-events-none h-[118%] rounded-none [zoom:0.85] [&>div]:min-h-full [&>div]:rounded-none" />
        <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-card to-transparent" />
      </button>
      <div className="flex flex-1 flex-col gap-2.5 border-t p-4">
        <div className="flex items-start justify-between gap-2">
          {imageHeader ? (
            <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted" title="Image header">
              {headerThumbUrl ? <img src={headerThumbUrl} alt="" loading="lazy" className="size-full object-cover" /> : <ImageIcon className="size-4 text-muted-foreground" aria-hidden />}
            </span>
          ) : null}
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-mono text-sm font-medium" title={template.name}>
              {template.name}
            </h3>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
              <span>{CATEGORY_INFO[template.category]?.label ?? template.category}</span>
              <span aria-hidden>·</span>
              <Languages className="size-3" aria-hidden />
              <span className="truncate">{languageLabel(template.language)}</span>
            </p>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" className="-mt-1 -mr-1.5 shrink-0" aria-label={`Actions for ${template.name}`}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onSelect={onOpen}>
                <Eye /> View details
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={onUse} disabled={!approved}>
                <Rocket /> Use in campaign
              </DropdownMenuItem>
              {canDelete ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={onDelete}>
                    <Trash2 /> Delete
                  </DropdownMenuItem>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge kind="template" status={template.status} size="sm" />
          {template.quality_score ? (
            <StatusBadge
              kind="quality"
              status={template.quality_score.toUpperCase()}
              label={`Quality: ${getStatusDef('quality', template.quality_score.toUpperCase()).label.toLowerCase()}`}
              size="sm"
              dot={false}
            />
          ) : null}
        </div>
        {template.status === 'REJECTED' && template.rejected_reason ? (
          <p className="flex items-start gap-1.5 rounded-md bg-destructive/8 px-2 py-1.5 text-xs text-destructive">
            <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden />
            <span className="line-clamp-2">{template.rejected_reason.replace(/_/g, ' ').toLowerCase()}</span>
          </p>
        ) : null}
        <p className={cn('mt-auto text-[11px] text-muted-foreground')}>
          {template.synced_at ? `Synced ${formatRelative(template.synced_at)}` : `Updated ${formatRelative(template.updated_at)}`}
        </p>
      </div>
    </article>
  )
}

export function TemplateCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <Skeleton className="h-56 rounded-none" />
      <div className="space-y-2.5 border-t p-4">
        <Skeleton className="h-4 w-3/5" />
        <Skeleton className="h-3 w-2/5" />
        <Skeleton className="h-5 w-20 rounded-full" />
      </div>
    </div>
  )
}
