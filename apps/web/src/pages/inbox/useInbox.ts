import { useCallback } from 'react'
import { useInfiniteQuery, useQuery, useQueryClient, type InfiniteData, type QueryClient, type QueryKey } from '@tanstack/react-query'

import { useWorkspaceId } from '@/hooks/useWorkspace'
import { fetchContactWithTags } from '@/lib/contacts'
import { qk } from '@/lib/queryKeys'
import { ilikeAny } from '@/lib/search'
import { supabase } from '@/lib/supabase'
import type { Contact, ContactWithTags, Conversation, Message } from '@/lib/types'

// ───────────────────────── types ─────────────────────────

export type InboxContact = Pick<Contact, 'id' | 'name' | 'phone' | 'opt_in_status' | 'last_inbound_at'>
export type InboxConversation = Conversation & { contact: InboxContact | null }
export type InboxFilter = 'all' | 'unread' | 'open' | 'closed'
export type ConversationListParams = { filter: InboxFilter; search: string }

/** Client-side message (optimistic rows carry a temp id + local error). */
export type ThreadMessage = Message & { optimistic?: boolean }

export const CONVERSATION_PAGE = 30
export const MESSAGE_PAGE = 50

const CONVERSATION_COLUMNS =
  'id, workspace_id, contact_id, status, assigned_to, unread_count, last_message_at, last_message_preview, last_message_direction, created_at, updated_at, contact:contacts!inner(id, name, phone, opt_in_status, last_inbound_at)' as const

const MESSAGE_COLUMNS =
  'id, workspace_id, conversation_id, contact_id, direction, type, body, payload, wa_message_id, status, error_code, error_message, campaign_id, template_name, sent_by, created_at, status_updated_at' as const

// ───────────────────────── conversations ─────────────────────────

export function matchesFilter(c: Pick<Conversation, 'status' | 'unread_count'>, filter: InboxFilter) {
  if (filter === 'unread') return c.unread_count > 0
  if (filter === 'open') return c.status === 'open'
  if (filter === 'closed') return c.status === 'closed'
  return true
}

export function sortConversations<T extends Pick<Conversation, 'last_message_at' | 'created_at'>>(list: T[]): T[] {
  const ts = (c: T) => new Date(c.last_message_at ?? c.created_at).getTime() || 0
  return [...list].sort((a, b) => ts(b) - ts(a))
}

export function useConversations(params: ConversationListParams) {
  const ws = useWorkspaceId()
  return useInfiniteQuery({
    queryKey: qk.conversations(ws, params),
    initialPageParam: 0,
    getNextPageParam: (last: InboxConversation[], all) => (last.length === CONVERSATION_PAGE ? all.length * CONVERSATION_PAGE : undefined),
    queryFn: async ({ pageParam, signal }) => {
      let q = supabase.from('conversations').select(CONVERSATION_COLUMNS).eq('workspace_id', ws)
      if (params.filter === 'unread') q = q.gt('unread_count', 0)
      else if (params.filter === 'open') q = q.eq('status', 'open')
      else if (params.filter === 'closed') q = q.eq('status', 'closed')
      const or = ilikeAny(params.search, ['name'], ['phone'])
      if (or) q = q.or(or, { referencedTable: 'contact' })
      const { data, error } = await q
        .order('last_message_at', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false })
        .range(pageParam, pageParam + CONVERSATION_PAGE - 1)
        .abortSignal(signal)
      if (error) throw error
      return (data ?? []) as unknown as InboxConversation[]
    },
  })
}

/** Find a conversation in any cached list page (for instant headers). */
function findCachedConversation(queryClient: QueryClient, ws: string, id: string): InboxConversation | undefined {
  for (const [, data] of queryClient.getQueriesData<InfiniteData<InboxConversation[]>>({ queryKey: qk.conversations(ws) })) {
    const hit = data?.pages.flat().find((c) => c.id === id)
    if (hit) return hit
  }
  return undefined
}

export function useConversation(id: string) {
  const ws = useWorkspaceId()
  const queryClient = useQueryClient()
  return useQuery<InboxConversation | null>({
    queryKey: qk.conversation(ws, id),
    placeholderData: () => findCachedConversation(queryClient, ws, id),
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from('conversations')
        .select(CONVERSATION_COLUMNS)
        .eq('workspace_id', ws)
        .eq('id', id)
        .abortSignal(signal)
        .maybeSingle()
      if (error) throw error
      return (data ?? null) as unknown as InboxConversation | null
    },
  })
}

export type ConversationPatch = Partial<InboxConversation> | ((c: InboxConversation) => Partial<InboxConversation>)

/**
 * Patch a conversation everywhere it is cached (list pages + detail). List pages
 * are re-sorted and rows that no longer match a list's filter are dropped.
 * Returns the keys of lists the row now belongs to but isn't loaded in (refetch those).
 */
export function patchConversationCaches(
  queryClient: QueryClient,
  ws: string,
  id: string,
  patch: ConversationPatch,
  /** status/unread of the updated row, to decide which unloaded lists it now belongs to */
  probe?: Pick<Conversation, 'status' | 'unread_count'>,
): QueryKey[] {
  const apply = (c: InboxConversation): InboxConversation => ({ ...c, ...(typeof patch === 'function' ? patch(c) : patch) })
  const missing: QueryKey[] = []
  queryClient.setQueryData<InboxConversation | null>(qk.conversation(ws, id), (old) => (old ? apply(old) : old))
  for (const [key, data] of queryClient.getQueriesData<InfiniteData<InboxConversation[], number>>({ queryKey: qk.conversations(ws) })) {
    if (!data) continue
    const params = (key[2] ?? { filter: 'all', search: '' }) as ConversationListParams
    const flat = data.pages.flat()
    const idx = flat.findIndex((c) => c.id === id)
    if (idx === -1) {
      if (probe && matchesFilter(probe, params.filter)) missing.push(key)
      continue
    }
    const updated = apply(flat[idx]!)
    const next = flat.filter((c) => c.id !== id)
    if (matchesFilter(updated, params.filter)) next.push(updated)
    const sorted = sortConversations(next)
    // Re-chunk keeping the original page sizes so pagination offsets stay sensible.
    const pages: InboxConversation[][] = []
    let offset = 0
    data.pages.forEach((p, i) => {
      const size = Math.max(0, i === data.pages.length - 1 ? sorted.length - offset : p.length)
      pages.push(sorted.slice(offset, offset + size))
      offset += size
    })
    queryClient.setQueryData(key, { ...data, pages })
  }
  return missing
}

// ───────────────────────── contact ─────────────────────────

export function useInboxContact(contactId: string | null | undefined) {
  const ws = useWorkspaceId()
  return useQuery({
    queryKey: qk.contact(ws, contactId ?? ''),
    enabled: !!contactId,
    queryFn: () => fetchContactWithTags(ws, contactId!),
  })
}

export function patchContactCache(queryClient: QueryClient, ws: string, contactId: string, patch: Partial<ContactWithTags>) {
  queryClient.setQueryData<ContactWithTags | null>(qk.contact(ws, contactId), (old) => (old ? { ...old, ...patch } : old))
}

// ───────────────────────── messages ─────────────────────────

export function useMessages(conversationId: string) {
  const ws = useWorkspaceId()
  return useInfiniteQuery({
    queryKey: qk.messages(ws, conversationId),
    initialPageParam: null as string | null,
    // pages are newest-first; the cursor is the oldest created_at of the last page
    getNextPageParam: (last: ThreadMessage[]) => (last.length === MESSAGE_PAGE ? (last[last.length - 1]?.created_at ?? null) : null),
    staleTime: 15_000,
    queryFn: async ({ pageParam, signal }) => {
      let q = supabase.from('messages').select(MESSAGE_COLUMNS).eq('workspace_id', ws).eq('conversation_id', conversationId)
      if (pageParam) q = q.lt('created_at', pageParam)
      const { data, error } = await q.order('created_at', { ascending: false }).limit(MESSAGE_PAGE).abortSignal(signal)
      if (error) throw error
      return (data ?? []) as ThreadMessage[]
    },
  })
}

type MessagesData = InfiniteData<ThreadMessage[], string | null>

/** Helpers to mutate the messages cache of one conversation. */
export function useMessageCache(conversationId: string) {
  const ws = useWorkspaceId()
  const queryClient = useQueryClient()

  const update = useCallback(
    (fn: (pages: ThreadMessage[][]) => ThreadMessage[][]) =>
      queryClient.setQueryData<MessagesData>(qk.messages(ws, conversationId), (old) =>
        old ? { ...old, pages: fn(old.pages) } : { pages: fn([[]]), pageParams: [null] },
      ),
    [queryClient, ws, conversationId],
  )

  /** Insert newest message (dedupe by id; drops a matching optimistic row). */
  const upsert = useCallback(
    (msg: ThreadMessage, replaceId?: string) =>
      update((pages) => {
        const exists = pages.some((p) => p.some((m) => m.id === msg.id))
        let next = pages.map((p) =>
          p
            .filter((m) => m.id !== replaceId)
            .map((m) => (m.id === msg.id ? { ...m, ...msg, optimistic: false } : m)),
        )
        if (!exists) {
          // drop the optimistic twin of a realtime outbound insert
          if (!replaceId && msg.direction === 'outbound' && msg.type === 'text') {
            let dropped = false
            next = next.map((p) =>
              p.filter((m) => {
                if (!dropped && m.optimistic && m.status === 'pending' && m.body === msg.body) {
                  dropped = true
                  return false
                }
                return true
              }),
            )
          }
          const [first = [], ...rest] = next
          next = [[msg, ...first].sort((a, b) => b.created_at.localeCompare(a.created_at)), ...rest]
        }
        return next
      }),
    [update],
  )

  const patch = useCallback(
    (id: string, patchData: Partial<ThreadMessage>) =>
      update((pages) => pages.map((p) => p.map((m) => (m.id === id ? { ...m, ...patchData } : m)))),
    [update],
  )

  const remove = useCallback((id: string) => update((pages) => pages.map((p) => p.filter((m) => m.id !== id))), [update])

  return { upsert, patch, remove }
}
