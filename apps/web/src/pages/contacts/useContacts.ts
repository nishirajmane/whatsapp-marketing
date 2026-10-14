import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { useWorkspaceId } from '@/hooks/useWorkspace'
import { CONTACT_COLUMNS } from '@/lib/contacts'
import { qk } from '@/lib/queryKeys'
import { chunk, ilikeAny } from '@/lib/search'
import { supabase } from '@/lib/supabase'
import type { Contact, ContactSource, OptInStatus, Tag } from '@/lib/types'

export type ContactSort = 'created_at' | 'name' | 'last_message_at'
export type ContactFilters = {
  search: string
  tagIds: string[]
  optIn: OptInStatus | 'all'
  source: ContactSource | 'all'
}
export type ContactListParams = ContactFilters & {
  page: number
  pageSize: number
  sort: ContactSort
  ascending: boolean
}

export type ContactRow = Contact & { tags: { tag_id: string }[] }

export const EMPTY_FILTERS: ContactFilters = { search: '', tagIds: [], optIn: 'all', source: 'all' }

export const hasActiveFilters = (f: ContactFilters) => !!f.search || f.tagIds.length > 0 || f.optIn !== 'all' || f.source !== 'all'

/** Base filtered query (shared by the table and CSV export). */
function filteredContacts(ws: string, f: ContactFilters, count: boolean) {
  const columns = f.tagIds.length
    ? `${CONTACT_COLUMNS}, tags:contact_tags(tag_id), tf:contact_tags!inner(tag_id)`
    : `${CONTACT_COLUMNS}, tags:contact_tags(tag_id)`
  let q = supabase
    .from('contacts')
    .select(columns, count ? { count: 'exact' } : undefined)
    .eq('workspace_id', ws)
  if (f.tagIds.length) q = q.in('tf.tag_id', f.tagIds)
  if (f.optIn !== 'all') q = q.eq('opt_in_status', f.optIn)
  if (f.source !== 'all') q = q.eq('source', f.source)
  const or = ilikeAny(f.search, ['name', 'email'], ['phone'])
  if (or) q = q.or(or)
  return q
}

function stripFilterEmbed(rows: unknown[]): ContactRow[] {
  return rows.map((r) => {
    const { tf: _tf, ...rest } = r as ContactRow & { tf?: unknown }
    return rest
  })
}

export function useContactList(params: ContactListParams) {
  const ws = useWorkspaceId()
  return useQuery({
    queryKey: qk.contacts(ws, params),
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }) => {
      const from = (params.page - 1) * params.pageSize
      const { data, error, count } = await filteredContacts(ws, params, true)
        .order(params.sort, { ascending: params.ascending, nullsFirst: false })
        .order('id', { ascending: true })
        .range(from, from + params.pageSize - 1)
        .abortSignal(signal)
      if (error) throw error
      return { rows: stripFilterEmbed(data ?? []), total: count ?? 0 }
    },
  })
}

/** Does the workspace have any contacts at all? (for the first-run empty state) */
export function useHasContacts() {
  const ws = useWorkspaceId()
  return useQuery({
    queryKey: qk.contacts(ws, { exists: true }),
    queryFn: async () => {
      const { count, error } = await supabase.from('contacts').select('id', { count: 'exact', head: true }).eq('workspace_id', ws)
      if (error) throw error
      return (count ?? 0) > 0
    },
  })
}

// ───────────────────────── export ─────────────────────────

const EXPORT_CHUNK = 1000

/** Fetch every contact matching the filters (or the given ids) in chunks of 1000. */
export async function fetchContactsForExport(
  ws: string,
  filters: ContactFilters,
  { ids, onProgress, signal }: { ids?: string[]; onProgress?: (loaded: number, total: number | null) => void; signal?: AbortSignal } = {},
): Promise<ContactRow[]> {
  const out: ContactRow[] = []
  if (ids?.length) {
    for (const part of chunk(ids, 150)) {
      if (signal?.aborted) throw new DOMException('Export cancelled', 'AbortError')
      const { data, error } = await supabase
        .from('contacts')
        .select(`${CONTACT_COLUMNS}, tags:contact_tags(tag_id)`)
        .eq('workspace_id', ws)
        .in('id', part)
      if (error) throw error
      out.push(...((data ?? []) as unknown as ContactRow[]))
      onProgress?.(out.length, ids.length)
    }
    return out
  }
  let total: number | null = null
  for (let from = 0; ; from += EXPORT_CHUNK) {
    if (signal?.aborted) throw new DOMException('Export cancelled', 'AbortError')
    const { data, error, count } = await filteredContacts(ws, filters, from === 0)
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .range(from, from + EXPORT_CHUNK - 1)
    if (error) throw error
    if (from === 0) total = count ?? null
    const rows = stripFilterEmbed(data ?? [])
    out.push(...rows)
    onProgress?.(out.length, total)
    if (rows.length < EXPORT_CHUNK) break
  }
  return out
}

/** Flatten contacts into CSV rows (tags joined with "; ", attributes as columns). */
export function contactsToCsvRows(rows: ContactRow[], tagsById: Map<string, Tag>) {
  const attrKeys = new Set<string>()
  for (const r of rows) for (const k of Object.keys(r.attributes ?? {})) attrKeys.add(k)
  const attrCols = [...attrKeys].sort()
  const columns = ['phone', 'name', 'email', 'opt_in_status', 'tags', 'source', 'notes', 'created_at', 'last_message_at', ...attrCols]
  const data = rows.map((r) => {
    const row: Record<string, string> = {
      phone: `+${r.phone}`,
      name: r.name ?? '',
      email: r.email ?? '',
      opt_in_status: r.opt_in_status,
      tags: r.tags
        .map((t) => tagsById.get(t.tag_id)?.name)
        .filter(Boolean)
        .join('; '),
      source: r.source,
      notes: r.notes ?? '',
      created_at: r.created_at,
      last_message_at: r.last_message_at ?? '',
    }
    for (const k of attrCols) {
      const v = r.attributes?.[k]
      row[k] = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)
    }
    return row
  })
  return { columns, data }
}

// ───────────────────────── bulk writes ─────────────────────────

export async function deleteContacts(ws: string, ids: string[]) {
  for (const part of chunk(ids, 150)) {
    const { error } = await supabase.from('contacts').delete().eq('workspace_id', ws).in('id', part)
    if (error) throw error
  }
}

export async function bulkUpdateContacts(ws: string, ids: string[], patch: Partial<Contact>) {
  for (const part of chunk(ids, 150)) {
    const { error } = await supabase.from('contacts').update(patch).eq('workspace_id', ws).in('id', part)
    if (error) throw error
  }
}
