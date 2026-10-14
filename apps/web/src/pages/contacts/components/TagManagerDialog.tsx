import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Pencil, Plus, Tags, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'

import { Popover, PopoverContent, PopoverTrigger } from '@/components/animate-ui/components/radix/popover'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { EmptyState } from '@/components/shared/EmptyState'
import { ResponsiveDialog } from '@/components/shared/ResponsiveDialog'
import { TagBadge, TagColorSwatch } from '@/components/shared/TagBadge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { nextTagColor, useCreateTag, useTags } from '@/hooks/useTags'
import { useWorkspaceId } from '@/hooks/useWorkspace'
import { getErrorMessage } from '@/lib/api'
import { TAG_COLOR_NAMES, TAG_COLORS } from '@/lib/constants'
import { formatNumber, plural } from '@/lib/format'
import { qk } from '@/lib/queryKeys'
import { supabase } from '@/lib/supabase'
import type { Tag } from '@/lib/types'
import { cn } from '@/lib/utils'

function ColorPicker({ value, onChange, label }: { value: string; onChange: (c: string) => void; label: string }) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-background hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none md:size-8"
          aria-label={label}
        >
          <TagColorSwatch color={value} className="ring-0" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-2">
        <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Tag colour">
          {TAG_COLOR_NAMES.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={value === c}
              aria-label={TAG_COLORS[c].label}
              onClick={() => {
                onChange(c)
                setOpen(false)
              }}
              className={cn(
                'flex size-9 items-center justify-center rounded-md hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                value === c && 'bg-muted ring-1 ring-border',
              )}
            >
              <span className={cn('size-4 rounded-full', TAG_COLORS[c].swatch)} />
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}

type TagWithCount = Tag & { count: number }

function TagRow({ tag }: { tag: TagWithCount }) {
  const ws = useWorkspaceId()
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(tag.name)

  const update = useMutation({
    mutationFn: async (patch: Partial<Pick<Tag, 'name' | 'color'>>) => {
      const { error } = await supabase.from('tags').update(patch).eq('workspace_id', ws).eq('id', tag.id)
      if (error) throw error
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.tags(ws) })
      setEditing(false)
    },
    onError: (err) => {
      const code = typeof err === 'object' && err && 'code' in err ? (err as { code: string }).code : ''
      toast.error(code === '23505' ? 'A tag with this name already exists' : getErrorMessage(err, 'Could not update tag'))
    },
  })

  const saveName = () => {
    const clean = name.trim().replace(/\s+/g, ' ').slice(0, 40)
    if (!clean || clean === tag.name) {
      setName(tag.name)
      setEditing(false)
      return
    }
    update.mutate({ name: clean })
  }

  return (
    <li className="flex items-center gap-2 px-1 py-2">
      <ColorPicker value={tag.color} onChange={(color) => update.mutate({ color })} label={`Change colour of ${tag.name}`} />
      {editing ? (
        <form
          className="flex min-w-0 flex-1 items-center gap-1"
          onSubmit={(e) => {
            e.preventDefault()
            saveName()
          }}
        >
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
            maxLength={40}
            aria-label="Tag name"
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation()
                setName(tag.name)
                setEditing(false)
              }
            }}
          />
          <Button type="submit" size="icon-sm" variant="ghost" aria-label="Save name" disabled={update.isPending}>
            {update.isPending ? <Spinner /> : <Check />}
          </Button>
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            aria-label="Cancel rename"
            onClick={() => {
              setName(tag.name)
              setEditing(false)
            }}
          >
            <X />
          </Button>
        </form>
      ) : (
        <>
          <div className="min-w-0 flex-1">
            <TagBadge name={tag.name} color={tag.color} />
          </div>
          <span className="shrink-0 font-numeric text-xs text-muted-foreground">{formatNumber(tag.count)}</span>
          <Button size="icon-sm" variant="ghost" onClick={() => setEditing(true)} aria-label={`Rename ${tag.name}`}>
            <Pencil />
          </Button>
          <ConfirmDialog
            trigger={
              <Button size="icon-sm" variant="ghost" className="text-muted-foreground hover:text-destructive" aria-label={`Delete ${tag.name}`}>
                <Trash2 />
              </Button>
            }
            title={`Delete “${tag.name}”?`}
            description={
              tag.count
                ? `It will be removed from ${plural(tag.count, 'contact')}. Contacts themselves are kept. Campaign drafts targeting this tag will need a new audience.`
                : 'No contacts use this tag.'
            }
            confirmLabel="Delete tag"
            onConfirm={async () => {
              const { error } = await supabase.from('tags').delete().eq('workspace_id', ws).eq('id', tag.id)
              if (error) throw error
              toast.success('Tag deleted')
              void queryClient.invalidateQueries({ queryKey: qk.tags(ws) })
              void queryClient.invalidateQueries({ queryKey: qk.contacts(ws) })
            }}
          />
        </>
      )}
    </li>
  )
}

export function TagManagerDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const ws = useWorkspaceId()
  const { tags } = useTags()
  const createTag = useCreateTag()
  const queryClient = useQueryClient()
  const [name, setName] = useState('')
  const [color, setColor] = useState<string>(() => nextTagColor(tags))

  const counts = useQuery({
    queryKey: [...qk.tags(ws), 'counts'],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tags')
        .select('id, workspace_id, name, color, created_at, contact_tags(count)')
        .eq('workspace_id', ws)
        .order('name', { ascending: true })
      if (error) throw error
      return (data as unknown as (Tag & { contact_tags: { count: number }[] })[]).map(({ contact_tags, ...t }) => ({
        ...t,
        count: contact_tags?.[0]?.count ?? 0,
      }))
    },
  })

  const add = async () => {
    const clean = name.trim()
    if (!clean) return
    if (tags.some((t) => t.name.toLowerCase() === clean.toLowerCase())) {
      toast.error('A tag with this name already exists')
      return
    }
    try {
      await createTag.mutateAsync({ name: clean, color })
      setName('')
      setColor(nextTagColor([...tags, { color }]))
      void queryClient.invalidateQueries({ queryKey: [...qk.tags(ws), 'counts'] })
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not create tag'))
    }
  }

  const list: TagWithCount[] = counts.data ?? []

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} title="Manage tags" description="Tags group contacts for filtering and campaign audiences." size="md">
      <div className="space-y-4">
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            void add()
          }}
        >
          <ColorPicker value={color} onChange={setColor} label="New tag colour" />
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="New tag name" maxLength={40} aria-label="New tag name" />
          <Button type="submit" disabled={!name.trim() || createTag.isPending}>
            {createTag.isPending ? <Spinner /> : <Plus />} Add
          </Button>
        </form>

        {counts.isPending ? (
          <div className="space-y-2" aria-hidden>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-10 w-full rounded-lg" />
            ))}
          </div>
        ) : counts.isError ? (
          <p className="text-sm text-destructive">{getErrorMessage(counts.error)}</p>
        ) : list.length ? (
          <>
            <div className="flex justify-between px-1 text-xs font-medium text-muted-foreground">
              <span>{plural(list.length, 'tag')}</span>
              <span className="mr-[4.75rem]">Contacts</span>
            </div>
            <ul className="max-h-[50vh] divide-y overflow-y-auto rounded-xl border px-2 md:max-h-80">
              {list.map((t) => (
                <TagRow key={`${t.id}-${t.name}-${t.color}`} tag={t} />
              ))}
            </ul>
          </>
        ) : (
          <EmptyState variant="plain" size="sm" icon={Tags} title="No tags yet" description="Create tags like “VIP”, “Newsletter” or “Pune store”." />
        )}
      </div>
    </ResponsiveDialog>
  )
}
