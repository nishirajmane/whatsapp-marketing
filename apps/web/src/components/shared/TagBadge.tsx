import { X } from 'lucide-react'
import type { ReactNode } from 'react'

import { tagColor } from '@/lib/constants'
import { cn } from '@/lib/utils'

export type TagBadgeProps = {
  name: ReactNode
  /** emerald | sky | violet | amber | rose | slate | lime | orange (unknown → slate) */
  color?: string | null
  size?: 'sm' | 'md'
  /** Shows an × button. */
  onRemove?: () => void
  className?: string
}

/**
 * Coloured tag chip.
 * @example <TagBadge name={tag.name} color={tag.color} onRemove={() => remove(tag.id)} />
 */
export function TagBadge({ name, color, size = 'md', onRemove, className }: TagBadgeProps) {
  const c = tagColor(color)
  return (
    <span
      className={cn(
        'inline-flex max-w-full shrink-0 items-center gap-1.5 rounded-md font-medium ring-1 ring-inset',
        size === 'sm' ? 'h-5 px-1.5 text-[11px]' : 'h-6 px-2 text-xs',
        c.badge,
        onRemove && 'pr-1',
        className,
      )}
    >
      <span className={cn('size-1.5 shrink-0 rounded-full', c.dot)} aria-hidden />
      <span className="truncate">{name}</span>
      {onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          className="-my-1 ml-0.5 inline-flex size-4 items-center justify-center rounded-sm opacity-70 hover:bg-black/5 hover:opacity-100 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none dark:hover:bg-white/10"
          aria-label={typeof name === 'string' ? `Remove ${name}` : 'Remove'}
        >
          <X className="size-3" />
        </button>
      ) : null}
    </span>
  )
}

/** Small colour swatch for colour pickers. */
export function TagColorSwatch({ color, className }: { color: string; className?: string }) {
  return <span className={cn('inline-block size-3.5 rounded-full ring-2 ring-background', tagColor(color).swatch, className)} />
}
