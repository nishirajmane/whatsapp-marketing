import { useRef, useState, type KeyboardEvent } from 'react'
import { X } from 'lucide-react'

import { cn } from '@/lib/utils'

export type ChipInputProps = {
  value: string[]
  onChange: (value: string[]) => void
  placeholder?: string
  /** Transform each entry before adding (default: trim). e.g. (s) => s.toUpperCase() */
  transform?: (raw: string) => string
  /** Max chips. */
  max?: number
  disabled?: boolean
  /** id for the inner input (label htmlFor). */
  id?: string
  'aria-invalid'?: boolean
  className?: string
}

/**
 * Tag-style text entry (keywords, emails …). Enter / comma / Tab adds a chip,
 * Backspace on empty input removes the last one, paste splits on commas/newlines.
 * Duplicates (case-insensitive) are ignored.
 *
 * @example <ChipInput value={keywords} onChange={setKeywords} transform={(s) => s.toUpperCase()} />
 */
export function ChipInput({
  value,
  onChange,
  placeholder = 'Type and press Enter',
  transform = (s) => s.trim(),
  max,
  disabled,
  id,
  'aria-invalid': ariaInvalid,
  className,
}: ChipInputProps) {
  const [draft, setDraft] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const add = (raw: string) => {
    const parts = raw
      .split(/[,\n]/)
      .map((p) => transform(p).trim())
      .filter(Boolean)
    if (!parts.length) return
    const existing = new Set(value.map((v) => v.toLowerCase()))
    const next = [...value]
    for (const p of parts) {
      if (max && next.length >= max) break
      if (!existing.has(p.toLowerCase())) {
        existing.add(p.toLowerCase())
        next.push(p)
      }
    }
    if (next.length !== value.length) onChange(next)
    setDraft('')
  }

  const removeAt = (i: number) => onChange(value.filter((_, idx) => idx !== i))

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',' || (e.key === 'Tab' && draft.trim())) {
      e.preventDefault()
      add(draft)
    } else if (e.key === 'Backspace' && !draft && value.length) {
      removeAt(value.length - 1)
    }
  }

  return (
    <div
      onClick={() => inputRef.current?.focus()}
      aria-invalid={ariaInvalid}
      className={cn(
        'flex min-h-11 w-full cursor-text flex-wrap items-center gap-1.5 rounded-lg border border-input bg-background px-2 py-1.5 shadow-xs transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 aria-invalid:border-destructive md:min-h-9 dark:bg-input/30',
        disabled && 'pointer-events-none opacity-50',
        className,
      )}
    >
      {value.map((chip, i) => (
        <span
          key={`${chip}-${i}`}
          className="inline-flex h-7 max-w-full items-center gap-1 rounded-md bg-secondary pr-1 pl-2 font-mono text-xs font-medium text-secondary-foreground ring-1 ring-border md:h-6"
        >
          <span className="truncate">{chip}</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              removeAt(i)
            }}
            className="inline-flex size-5 items-center justify-center rounded-sm text-muted-foreground hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:size-4"
            aria-label={`Remove ${chip}`}
          >
            <X className="size-3" />
          </button>
        </span>
      ))}
      <input
        ref={inputRef}
        id={id}
        value={draft}
        disabled={disabled}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={onKeyDown}
        onBlur={() => draft.trim() && add(draft)}
        onPaste={(e) => {
          const text = e.clipboardData.getData('text')
          if (/[,\n]/.test(text)) {
            e.preventDefault()
            add(text)
          }
        }}
        placeholder={value.length ? '' : placeholder}
        className="h-7 min-w-[8ch] flex-1 bg-transparent px-1 text-base outline-none placeholder:text-muted-foreground md:h-6 md:text-sm"
      />
    </div>
  )
}
