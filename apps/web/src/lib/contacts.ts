/**
 * Contact data helpers shared by the Contacts page and the Inbox contact panel.
 * All queries are scoped by workspace id (RLS also enforces membership).
 */
import { chunk } from './search'
import { supabase } from './supabase'
import type { Contact, ContactWithTags, OptInStatus, Tag } from './types'

/** Columns for the contact detail (no `select('*')` needed, but contacts has no hidden columns). */
export const CONTACT_COLUMNS =
  'id, workspace_id, phone, name, email, attributes, opt_in_status, opted_in_at, opted_out_at, source, notes, last_inbound_at, last_message_at, created_at, updated_at' as const

/** Fetch one contact with its tags. Returns null when it doesn't exist (e.g. deleted). */
export async function fetchContactWithTags(workspaceId: string, contactId: string): Promise<ContactWithTags | null> {
  const { data, error } = await supabase
    .from('contacts')
    .select(`${CONTACT_COLUMNS}, contact_tags(tag:tags(id, workspace_id, name, color, created_at))`)
    .eq('workspace_id', workspaceId)
    .eq('id', contactId)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  const { contact_tags, ...contact } = data as Contact & { contact_tags: { tag: Tag | null }[] }
  return {
    ...contact,
    tags: (contact_tags ?? [])
      .map((ct) => ct.tag)
      .filter((t): t is Tag => !!t)
      .sort((a, b) => a.name.localeCompare(b.name)),
  }
}

/** Patch for an opt-in status change (keeps the consent timestamps meaningful). */
export function optInPatch(status: OptInStatus): Partial<Contact> {
  const now = new Date().toISOString()
  if (status === 'opted_in') return { opt_in_status: status, opted_in_at: now }
  if (status === 'opted_out') return { opt_in_status: status, opted_out_at: now }
  return { opt_in_status: status }
}

export async function updateContact(workspaceId: string, contactId: string, patch: Partial<Contact>) {
  const { error } = await supabase.from('contacts').update(patch).eq('workspace_id', workspaceId).eq('id', contactId)
  if (error) throw error
}

/** Add tags to contacts (idempotent). */
export async function addTagsToContacts(workspaceId: string, contactIds: string[], tagIds: string[]) {
  if (!contactIds.length || !tagIds.length) return
  const rows = contactIds.flatMap((contact_id) => tagIds.map((tag_id) => ({ contact_id, tag_id, workspace_id: workspaceId })))
  for (const part of chunk(rows, 1000)) {
    const { error } = await supabase.from('contact_tags').upsert(part, { onConflict: 'contact_id,tag_id', ignoreDuplicates: true })
    if (error) throw error
  }
}

/** Remove tags from contacts. */
export async function removeTagsFromContacts(workspaceId: string, contactIds: string[], tagIds: string[]) {
  if (!contactIds.length || !tagIds.length) return
  for (const ids of chunk(contactIds, 150)) {
    const { error } = await supabase
      .from('contact_tags')
      .delete()
      .eq('workspace_id', workspaceId)
      .in('tag_id', tagIds)
      .in('contact_id', ids)
    if (error) throw error
  }
}

/** Human message for Postgres errors we expect from contact writes. */
export function contactWriteError(error: unknown): string | null {
  const code = typeof error === 'object' && error && 'code' in error ? String((error as { code: unknown }).code) : ''
  if (code === '23505') return 'A contact with this phone number already exists'
  if (code === '23514') return 'Phone number must be 7–15 digits including the country code'
  return null
}

/** True when the 24-hour customer-service window is open. */
export function isWindowOpen(lastInboundAt: string | null | undefined, now = Date.now()): boolean {
  if (!lastInboundAt) return false
  const t = new Date(lastInboundAt).getTime()
  return Number.isFinite(t) && now - t < 24 * 3600_000
}

/** Milliseconds left in the 24h window (0 when closed). */
export function windowRemainingMs(lastInboundAt: string | null | undefined, now = Date.now()): number {
  if (!lastInboundAt) return 0
  const t = new Date(lastInboundAt).getTime()
  return Number.isFinite(t) ? Math.max(0, t + 24 * 3600_000 - now) : 0
}

/** "5h 12m" / "42m" */
export function formatDuration(ms: number): string {
  const totalMin = Math.max(0, Math.floor(ms / 60_000))
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  if (h && m) return `${h}h ${m}m`
  if (h) return `${h}h`
  return `${m}m`
}

export const OPT_IN_OPTIONS: { value: OptInStatus; label: string; description: string }[] = [
  { value: 'opted_in', label: 'Opted in', description: 'Agreed to receive WhatsApp messages from you' },
  { value: 'pending', label: 'Pending', description: 'Consent not confirmed — excluded from campaigns by default' },
  { value: 'opted_out', label: 'Opted out', description: 'Never receives campaigns or templates' },
]

export const SOURCE_LABELS: Record<string, string> = {
  manual: 'Manual',
  import: 'Import',
  inbound: 'Inbound',
  api: 'API',
}
