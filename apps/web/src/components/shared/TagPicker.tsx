import { useState, type ReactNode } from 'react'
import { Plus, Tags } from 'lucide-react'
import { toast } from 'sonner'

import { Popover, PopoverContent, PopoverTrigger } from '@/components/animate-ui/components/radix/popover'
import { Button } from '@/components/ui/button'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Spinner } from '@/components/ui/spinner'
import { useCreateTag, useTags } from '@/hooks/useTags'
import { getErrorMessage } from '@/lib/api'
import type { Tag } from '@/lib/types'
import { cn } from '@/lib/utils'
import { TagBadge, TagColorSwatch } from './TagBadge'

export type TagPickerProps = {
  /** Selected tag ids (shows a check mark). */
  selected?: string[]
  /** Called when a tag is picked. `selected` is the state *before* the toggle. */
  onToggle: (tag: Tag, wasSelected: boolean) => void
  /** Allow creating a tag from the search text (default true). */
  allowCreate?: boolean
  /** Close after each pick (single-select usage, e.g. bulk "Add tag"). */
  closeOnSelect?: boolean
  /** Custom trigger (rendered asChild). Defaults to a small "Add tag" button. */
  trigger?: ReactNode
  align?: 'start' | 'center' | 'end'
  disabled?: boolean
  /** Restrict the list (e.g. only tags present on the selection). */
  filter?: (tag: Tag) => boolean
  placeholder?: string
}

/**
 * Searchable tag menu with inline "Create tag".
 *
 * @example
 * <TagPicker selected={ids} onToggle={(tag, was) => setIds(was ? ids.filter(i => i !== tag.id) : [...ids, tag.id])} />
 */
export function TagPicker({
  selected = [],
  onToggle,
  allowCreate = true,
  closeOnSelect = false,
  trigger,
  align = 'start',
  disabled,
  filter,
  placeholder = 'Search or create tag…',
}: TagPickerProps) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const { tags, isLoading } = useTags()
  const createTag = useCreateTag()

  const visible = filter ? tags.filter(filter) : tags
  const term = search.trim()
  const exact = tags.some((t) => t.name.toLowerCase() === term.toLowerCase())

  const pick = (tag: Tag) => {
    onToggle(tag, selected.includes(tag.id))
    if (closeOnSelect) setOpen(false)
  }

  const create = async () => {
    try {
      const tag = await createTag.mutateAsync({ name: term })
      setSearch('')
      onToggle(tag, false)
      if (closeOnSelect) setOpen(false)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not create tag'))
    }
  }

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        if (!o) setSearch('')
      }}
    >
      <PopoverTrigger asChild disabled={disabled}>
        {trigger ?? (
          <Button type="button" variant="outline" size="sm" className="border-dashed" disabled={disabled}>
            <Plus /> Add tag
          </Button>
        )}
      </PopoverTrigger>
      <PopoverContent align={align} className="w-64 p-0">
        <Command loop>
          <CommandInput placeholder={placeholder} value={search} onValueChange={setSearch} aria-label="Search tags" />
          <CommandList>
            {isLoading ? (
              <div className="flex justify-center py-6">
                <Spinner />
              </div>
            ) : null}
            {!isLoading && !visible.length && !term ? (
              <div className="flex flex-col items-center gap-1.5 px-4 py-6 text-center text-sm text-muted-foreground">
                <Tags className="size-5" aria-hidden />
                {allowCreate ? 'No tags yet — type a name to create one.' : 'No tags to choose from.'}
              </div>
            ) : null}
            <CommandEmpty className={cn(allowCreate && term && 'hidden')}>No matching tags.</CommandEmpty>
            {visible.length ? (
              <CommandGroup>
                {visible.map((t) => (
                  <CommandItem
                    key={t.id}
                    value={`${t.name} ${t.id}`}
                    data-checked={selected.includes(t.id)}
                    onSelect={() => pick(t)}
                    className="min-h-10 md:min-h-8"
                  >
                    <TagColorSwatch color={t.color} className="ring-0" />
                    <span className="truncate">{t.name}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
            {allowCreate && term && !exact ? (
              <CommandGroup forceMount>
                <CommandItem
                  forceMount
                  value={`__create__ ${term}`}
                  onSelect={() => void create()}
                  disabled={createTag.isPending}
                  className="min-h-10 md:min-h-8"
                >
                  {createTag.isPending ? <Spinner /> : <Plus />}
                  <span className="truncate">
                    Create <TagBadge name={term.slice(0, 40)} size="sm" className="ml-1" />
                  </span>
                </CommandItem>
              </CommandGroup>
            ) : null}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

/** Selected tags as removable chips + a picker. Controlled by tag ids. */
export function TagMultiSelect({
  value,
  onChange,
  disabled,
  className,
}: {
  value: string[]
  onChange: (ids: string[]) => void
  disabled?: boolean
  className?: string
}) {
  const { byId } = useTags()
  return (
    <div className={cn('flex min-h-11 flex-wrap items-center gap-1.5 rounded-lg border border-input bg-background px-2 py-1.5 shadow-xs md:min-h-9 dark:bg-input/30', className)}>
      {value.map((id) => {
        const t = byId.get(id)
        if (!t) return null
        return <TagBadge key={id} name={t.name} color={t.color} onRemove={disabled ? undefined : () => onChange(value.filter((v) => v !== id))} />
      })}
      <TagPicker
        selected={value}
        disabled={disabled}
        onToggle={(tag, was) => onChange(was ? value.filter((v) => v !== tag.id) : [...value, tag.id])}
        trigger={
          <Button type="button" variant="ghost" size="xs" className="h-7 text-muted-foreground md:h-6" disabled={disabled}>
            <Plus /> {value.length ? 'Add' : 'Add tags'}
          </Button>
        }
      />
    </div>
  )
}
