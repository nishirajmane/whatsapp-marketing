import { useEffect, useRef, useState } from 'react'
import { Search, X } from 'lucide-react'

import { useDebounce } from '@/hooks/useDebounce'
import { cn } from '@/lib/utils'

export type SearchInputProps = {
  /** Debounced value callback. */
  onSearch: (value: string) => void
  /** Initial / externally controlled value (e.g. from URL params). */
  value?: string
  placeholder?: string
  /** ms, default 300 */
  debounce?: number
  className?: string
  autoFocus?: boolean
  'aria-label'?: string
}

/**
 * Search box with icon, clear button and debounced `onSearch`.
 * Press Escape to clear.
 *
 * @example <SearchInput placeholder="Search contacts…" onSearch={setSearch} />
 */
export function SearchInput({
  onSearch,
  value: externalValue = '',
  placeholder = 'Search…',
  debounce = 300,
  className,
  autoFocus,
  'aria-label': ariaLabel,
}: SearchInputProps) {
  const [value, setValue] = useState(externalValue)
  const debounced = useDebounce(value, debounce)
  const onSearchRef = useRef(onSearch)
  const lastEmitted = useRef(externalValue)

  useEffect(() => {
    onSearchRef.current = onSearch
  })

  // Sync external changes (e.g. URL reset).
  useEffect(() => {
    setValue(externalValue)
    lastEmitted.current = externalValue
  }, [externalValue])

  useEffect(() => {
    if (debounced === lastEmitted.current) return
    lastEmitted.current = debounced
    onSearchRef.current(debounced.trim())
  }, [debounced])

  return (
    <div className={cn('relative w-full sm:max-w-xs', className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <input
        type="search"
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && value) {
            e.stopPropagation()
            setValue('')
          }
        }}
        placeholder={placeholder}
        aria-label={ariaLabel ?? placeholder}
        className="h-11 w-full min-w-0 rounded-lg border border-input bg-background pr-9 pl-9 text-base shadow-xs transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:h-9 md:text-sm dark:bg-input/30 [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <button
          type="button"
          onClick={() => setValue('')}
          className="absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:size-6"
          aria-label="Clear search"
        >
          <X className="size-3.5" />
        </button>
      ) : null}
    </div>
  )
}
