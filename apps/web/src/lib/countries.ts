/** Country list for "default country code" selects (phone normalisation). */
import { getCountries, getCountryCallingCode, type CountryCode } from 'libphonenumber-js'

export type CountryOption = { code: CountryCode; name: string; dial: string; flag: string }

const PRIORITY: CountryCode[] = ['IN', 'US', 'GB', 'AE', 'SA', 'SG', 'AU', 'CA', 'ID', 'BR', 'MX', 'NG', 'KE', 'ZA', 'PK', 'BD']

const flagOf = (code: string) => String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65))

let cache: { priority: CountryOption[]; rest: CountryOption[] } | null = null

/** Priority countries first, then the rest alphabetically. */
export function countryOptions(): { priority: CountryOption[]; rest: CountryOption[] } {
  if (cache) return cache
  let names: Intl.DisplayNames | null = null
  try {
    names = new Intl.DisplayNames(['en'], { type: 'region' })
  } catch {
    names = null
  }
  const all = getCountries().map((code) => ({
    code,
    name: names?.of(code) ?? code,
    dial: `+${getCountryCallingCode(code)}`,
    flag: flagOf(code),
  }))
  const byCode = new Map(all.map((c) => [c.code, c]))
  const priority = PRIORITY.map((c) => byCode.get(c)).filter((c): c is CountryOption => !!c)
  const rest = all.filter((c) => !PRIORITY.includes(c.code)).sort((a, b) => a.name.localeCompare(b.name))
  cache = { priority, rest }
  return cache
}
