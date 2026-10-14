import { useState } from 'react'
import { Check, ChevronsUpDown, Languages } from 'lucide-react'

import { Popover, PopoverContent, PopoverTrigger } from '@/components/animate-ui/components/radix/popover'
import { Button } from '@/components/ui/button'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { TEMPLATE_LANGUAGES } from '@/lib/templates'
import { cn } from '@/lib/utils'

export function LanguageCombobox({
  id,
  value,
  onChange,
  invalid,
}: {
  id?: string
  value: string
  onChange: (code: string) => void
  invalid?: boolean
}) {
  const [open, setOpen] = useState(false)
  const current = TEMPLATE_LANGUAGES.find((l) => l.code === value)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-invalid={invalid || undefined}
          className="w-full justify-between font-normal"
        >
          <span className="flex min-w-0 items-center gap-2">
            <Languages className="text-muted-foreground" aria-hidden />
            <span className="truncate">{current ? current.label : value || 'Choose a language'}</span>
            {current ? <span className="font-mono text-xs text-muted-foreground">{current.code}</span> : null}
          </span>
          <ChevronsUpDown className="opacity-50" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) min-w-64 p-0" align="start">
        <Command>
          <CommandInput placeholder="Search languages…" />
          <CommandList className="max-h-64">
            <CommandEmpty>No language found.</CommandEmpty>
            <CommandGroup>
              {TEMPLATE_LANGUAGES.map((l) => (
                <CommandItem
                  key={l.code}
                  value={`${l.label} ${l.code}`}
                  onSelect={() => {
                    onChange(l.code)
                    setOpen(false)
                  }}
                >
                  <Check className={cn('size-4', l.code === value ? 'opacity-100' : 'opacity-0')} aria-hidden />
                  <span className="flex-1">{l.label}</span>
                  <span className="font-mono text-xs text-muted-foreground">{l.code}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
