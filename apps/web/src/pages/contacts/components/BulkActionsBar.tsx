import { useState } from 'react'
import { motion } from 'motion/react'
import { Download, ShieldCheck, Tag as TagIcon, TagsIcon, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/animate-ui/components/radix/dropdown-menu'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { TagPicker } from '@/components/shared/TagPicker'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { getErrorMessage } from '@/lib/api'
import { OPT_IN_OPTIONS } from '@/lib/contacts'
import { formatNumber, plural } from '@/lib/format'
import type { OptInStatus, Tag } from '@/lib/types'

type Props = {
  count: number
  onClear: () => void
  onAddTag: (tag: Tag) => Promise<void>
  onRemoveTag: (tag: Tag) => Promise<void>
  onSetOptIn: (status: OptInStatus) => Promise<void>
  onExport: () => Promise<void>
  onDelete: () => Promise<void>
}

export function BulkActionsBar({ count, onClear, onAddTag, onRemoveTag, onSetOptIn, onExport, onDelete }: Props) {
  const [busy, setBusy] = useState<string | null>(null)
  const [optInTarget, setOptInTarget] = useState<OptInStatus | null>(null)

  const run = async (key: string, fn: () => Promise<void>, success?: string) => {
    setBusy(key)
    try {
      await fn()
      if (success) toast.success(success)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  const label = plural(count, 'contact')

  return (
    <motion.div
      initial={{ y: 24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 24, opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] z-20 mt-3 md:bottom-4"
      role="region"
      aria-label="Bulk actions"
    >
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border bg-background/95 p-2 shadow-lg backdrop-blur sm:gap-2">
        <Button variant="ghost" size="icon-sm" onClick={onClear} aria-label="Clear selection">
          <X />
        </Button>
        <p className="mr-auto pr-1 text-sm font-medium whitespace-nowrap sm:pr-2">
          <span className="font-numeric">{formatNumber(count)}</span>
          <span className="max-sm:sr-only"> selected</span>
        </p>
        {busy ? <Spinner className="text-muted-foreground" /> : null}
        <TagPicker
          closeOnSelect
          align="end"
          onToggle={(tag) => void run('add', () => onAddTag(tag), `Tagged ${label} with “${tag.name}”`)}
          trigger={
            <Button variant="outline" size="sm" disabled={!!busy}>
              <TagIcon /> <span className="max-sm:hidden">Add tag</span>
            </Button>
          }
        />
        <TagPicker
          closeOnSelect
          align="end"
          allowCreate={false}
          placeholder="Remove which tag?"
          onToggle={(tag) => void run('remove', () => onRemoveTag(tag), `Removed “${tag.name}” from ${label}`)}
          trigger={
            <Button variant="outline" size="sm" disabled={!!busy}>
              <TagsIcon /> <span className="max-sm:hidden">Remove tag</span>
            </Button>
          }
        />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" disabled={!!busy}>
              <ShieldCheck /> <span className="max-sm:hidden">Opt-in</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>Set opt-in status</DropdownMenuLabel>
            {OPT_IN_OPTIONS.map((o) => (
              <DropdownMenuItem key={o.value} onSelect={() => setOptInTarget(o.value)}>
                {o.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <Button variant="outline" size="sm" disabled={!!busy} onClick={() => void run('export', onExport)}>
          <Download /> <span className="max-sm:hidden">Export</span>
        </Button>
        <ConfirmDialog
          trigger={
            <Button variant="destructive" size="sm" disabled={!!busy}>
              <Trash2 /> <span className="max-sm:hidden">Delete</span>
            </Button>
          }
          title={`Delete ${label}?`}
          description="Their conversations and message history are deleted too. Campaign statistics keep their totals. This can’t be undone."
          confirmLabel={`Delete ${label}`}
          onConfirm={async () => {
            await onDelete()
            toast.success(`Deleted ${label}`)
          }}
        />
      </div>

      <ConfirmDialog
        open={!!optInTarget}
        onOpenChange={(o) => !o && setOptInTarget(null)}
        variant={optInTarget === 'opted_out' ? 'destructive' : 'default'}
        title={`Mark ${label} as ${OPT_IN_OPTIONS.find((o) => o.value === optInTarget)?.label.toLowerCase()}?`}
        description={
          optInTarget === 'opted_in'
            ? 'Only do this if every selected contact agreed to receive WhatsApp messages from your business.'
            : optInTarget === 'opted_out'
              ? 'They will no longer receive campaigns or templates until they opt in again.'
              : 'Pending contacts are excluded from campaigns unless you choose to include them.'
        }
        confirmLabel="Update status"
        onConfirm={async () => {
          if (!optInTarget) return
          await onSetOptIn(optInTarget)
          toast.success('Opt-in status updated')
          setOptInTarget(null)
        }}
      />
    </motion.div>
  )
}
