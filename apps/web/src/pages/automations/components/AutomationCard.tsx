import { AlertTriangle, Copy, FileText, Hand, KeyRound, MoreHorizontal, Pencil, Trash2, Zap } from 'lucide-react'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/animate-ui/components/radix/dropdown-menu'
import { Switch } from '@/components/animate-ui/components/radix/switch'
import { Button } from '@/components/ui/button'
import { formatDateTime, formatNumber, formatRelative } from '@/lib/format'
import { formatWhatsAppText, stripWhatsAppFormatting, templatePreviewText } from '@/lib/templates'
import { cn } from '@/lib/utils'
import type { AutomationWithTemplate } from '../useAutomations'

const MATCH_LABEL = { exact: 'is exactly', contains: 'contains', starts_with: 'starts with' } as const

type Props = {
  automation: AutomationWithTemplate
  onEdit: () => void
  onDuplicate: () => void
  onDelete: () => void
  onToggle: (active: boolean) => void
  toggling?: boolean
}

export function AutomationCard({ automation: a, onEdit, onDuplicate, onDelete, onToggle, toggling }: Props) {
  const welcome = a.trigger_type === 'welcome'
  const TriggerIcon = welcome ? Hand : KeyRound
  const templateBroken = a.response_type === 'template' && (!a.template || a.template.status !== 'APPROVED')
  const switchId = `auto-${a.id}`

  return (
    <article
      className={cn(
        'group flex flex-col rounded-xl border bg-card shadow-xs transition-[box-shadow,border-color] hover:border-primary/25 hover:shadow-md',
        !a.is_active && 'bg-card/60',
      )}
    >
      <div className="flex items-start gap-3 p-4 pb-3">
        <span
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-xl',
            a.is_active ? (welcome ? 'bg-highlight/20 text-highlight-foreground dark:text-highlight' : 'bg-muted text-primary-ink') : 'bg-muted text-muted-foreground',
          )}
        >
          <TriggerIcon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold tracking-tight">
            <button type="button" onClick={onEdit} className="max-w-full truncate rounded-sm text-left hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
              {a.name}
            </button>
          </h3>
          <p className="text-xs text-muted-foreground">{welcome ? 'Welcome message · first message from a contact' : `Keyword · message ${MATCH_LABEL[a.match_type]}`}</p>
        </div>
        <div className="flex items-center gap-1">
          <label htmlFor={switchId} className="sr-only">
            {a.is_active ? 'Pause' : 'Activate'} {a.name}
          </label>
          <Switch id={switchId} checked={a.is_active} disabled={toggling} onCheckedChange={(v) => onToggle(v)} />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${a.name}`}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem onSelect={onEdit}>
                <Pencil /> Edit
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={onDuplicate}>
                <Copy /> Duplicate
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={onDelete}>
                <Trash2 /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {!welcome ? (
        <div className="flex flex-wrap gap-1.5 px-4 pb-3">
          {a.keywords.slice(0, 8).map((k) => (
            <span key={k} className="inline-flex h-6 items-center rounded-md bg-secondary px-2 font-mono text-xs font-medium ring-1 ring-border">
              {k}
            </span>
          ))}
          {a.keywords.length > 8 ? <span className="text-xs text-muted-foreground">+{a.keywords.length - 8} more</span> : null}
        </div>
      ) : null}

      <div className="mx-4 mb-3 flex-1 rounded-lg bg-wa-wallpaper p-2.5">
        <div className="ml-auto max-w-[92%] rounded-lg rounded-tr-none bg-wa-bubble-out px-2.5 py-1.5 text-[13px] leading-snug shadow-[0_1px_0.5px_rgb(0_0_0/0.13)]">
          {a.response_type === 'template' ? (
            <>
              <span className="mb-0.5 flex items-center gap-1 text-[11px] font-medium text-wa-meta">
                <FileText className="size-3" aria-hidden /> <span className="truncate font-mono">{a.template?.name ?? 'Deleted template'}</span>
              </span>
              <span className="line-clamp-3">{a.template ? templatePreviewText(a.template.components, 200) : '—'}</span>
            </>
          ) : (
            <span className="line-clamp-3 break-words" title={stripWhatsAppFormatting(a.response_text ?? '')}>
              {formatWhatsAppText(a.response_text ?? '', { linkify: false })}
            </span>
          )}
        </div>
      </div>

      {templateBroken ? (
        <p className="mx-4 mb-3 flex items-center gap-1.5 rounded-md bg-warning/10 px-2.5 py-1.5 text-xs text-warning">
          <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
          {a.template ? `Template is ${a.template.status.toLowerCase()} — this rule won’t send.` : 'Template was deleted — edit to choose another.'}
        </p>
      ) : null}

      <footer className="flex items-center gap-3 border-t px-4 py-2.5 text-xs text-muted-foreground">
        <span className="flex items-center gap-1" title="Times this automation replied">
          <Zap className="size-3.5" aria-hidden />
          <span className="font-numeric font-medium text-foreground">{formatNumber(a.run_count)}</span> runs
        </span>
        <span title={formatDateTime(a.last_run_at)}>{a.last_run_at ? `Last ${formatRelative(a.last_run_at)}` : 'Never run'}</span>
        <span className="ml-auto font-numeric" title="Priority — higher runs first">
          P{a.priority}
        </span>
        <span className={cn('inline-flex items-center gap-1 font-medium', a.is_active ? 'text-primary-ink' : 'text-muted-foreground')}>
          <span className={cn('size-1.5 rounded-full', a.is_active ? 'bg-primary' : 'bg-muted-foreground/50')} aria-hidden />
          {a.is_active ? 'Active' : 'Paused'}
        </span>
      </footer>
    </article>
  )
}
