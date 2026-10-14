/**
 * PostgREST search helpers.
 *
 * `.or()` filters are sent verbatim, so user input containing commas,
 * parentheses or quotes would break the filter. Values are wrapped in
 * double quotes (PostgREST's reserved-character escape) with `"` and `\`
 * escaped.
 */

/** Quote a value for use inside a PostgREST logic tree (`or=(…)`). */
export function quotePostgrestValue(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
}

/**
 * Build an `or` filter string doing case-insensitive "contains" on several columns.
 * Phone columns (digits only in storage) match the digits typed by the user,
 * so "+91 98765" still finds "919876543210".
 *
 * @example supabase.from('contacts').select('id').or(ilikeAny(q, ['name', 'email'], ['phone']))
 */
export function ilikeAny(query: string, textColumns: string[], phoneColumns: string[] = []): string | null {
  const q = query.trim().replace(/\s+/g, ' ')
  if (!q) return null
  const parts = textColumns.map((c) => `${c}.ilike.${quotePostgrestValue(`%${q}%`)}`)
  const digits = q.replace(/\D/g, '')
  if (digits.length >= 2) {
    for (const c of phoneColumns) parts.push(`${c}.ilike.${quotePostgrestValue(`%${digits}%`)}`)
  } else if (/^\d+$/.test(q)) {
    for (const c of phoneColumns) parts.push(`${c}.ilike.${quotePostgrestValue(`%${q}%`)}`)
  }
  return parts.join(',')
}

/** Split an array into chunks (for `.in()` filters that must stay under URL limits). */
export function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}
