import { useEffect, useRef } from 'react'
import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js'

import { supabase } from '@/lib/supabase'

export type RealtimeTable = 'messages' | 'conversations' | 'campaigns'
export type RealtimeEvent = '*' | 'INSERT' | 'UPDATE' | 'DELETE'

export type RealtimeOptions = {
  event?: RealtimeEvent
  /** Disable the subscription (e.g. until an id is known). */
  enabled?: boolean
}

let channelSeq = 0

/**
 * Subscribe to Supabase Realtime `postgres_changes` on a table.
 * Only `messages`, `conversations`, `campaigns` are in the realtime publication.
 *
 * `filter` uses PostgREST syntax and should ALWAYS scope to the workspace
 * (RLS also applies): e.g. `workspace_id=eq.${workspaceId}` or
 * `conversation_id=eq.${id}`. Pass `null` to pause.
 *
 * The latest `onChange` is always used (no need to memoise it).
 *
 * @example
 * useRealtime('conversations', `workspace_id=eq.${workspaceId}`, () => {
 *   queryClient.invalidateQueries({ queryKey: ['conversations', workspaceId] })
 * })
 */
export function useRealtime<Row extends Record<string, unknown> = Record<string, unknown>>(
  table: RealtimeTable,
  filter: string | null,
  onChange: (payload: RealtimePostgresChangesPayload<Row>) => void,
  { event = '*', enabled = true }: RealtimeOptions = {},
) {
  const handlerRef = useRef(onChange)
  useEffect(() => {
    handlerRef.current = onChange
  })

  useEffect(() => {
    if (!enabled || filter === null) return
    const name = `rt:${table}:${filter}:${++channelSeq}`
    const channel = supabase
      .channel(name)
      .on<Row>(
        'postgres_changes',
        { event: event as '*', schema: 'public', table, filter: filter || undefined },
        (payload) => handlerRef.current(payload),
      )
      .subscribe()
    return () => {
      void supabase.removeChannel(channel)
    }
  }, [table, filter, event, enabled])
}
