import type { CountryCode } from 'libphonenumber-js'

import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from '@/components/ui/select'
import { countryOptions } from '@/lib/countries'
import { cn } from '@/lib/utils'

/** Default-country picker for numbers entered without a country code. */
export function CountrySelect({
  value,
  onChange,
  id,
  className,
  size,
}: {
  value: CountryCode
  onChange: (code: CountryCode) => void
  id?: string
  className?: string
  size?: 'sm' | 'default'
}) {
  const { priority, rest } = countryOptions()
  return (
    <Select value={value} onValueChange={(v) => onChange(v as CountryCode)}>
      <SelectTrigger id={id} size={size} className={cn('w-full', className)} aria-label="Default country code">
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="max-h-80">
        <SelectGroup>
          <SelectLabel>Common</SelectLabel>
          {priority.map((c) => (
            <SelectItem key={c.code} value={c.code}>
              <span aria-hidden>{c.flag}</span>
              <span className="truncate">{c.name}</span>
              <span className="font-numeric text-muted-foreground">{c.dial}</span>
            </SelectItem>
          ))}
        </SelectGroup>
        <SelectSeparator />
        <SelectGroup>
          <SelectLabel>All countries</SelectLabel>
          {rest.map((c) => (
            <SelectItem key={c.code} value={c.code}>
              <span aria-hidden>{c.flag}</span>
              <span className="truncate">{c.name}</span>
              <span className="font-numeric text-muted-foreground">{c.dial}</span>
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
