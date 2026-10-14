import { useCallback } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'

import { api } from '@/lib/api'
import { remaining } from '@/lib/plan'
import { qk } from '@/lib/queryKeys'
import { useWorkspace } from './useWorkspace'

/**
 * Plan + usage for the current workspace (refetches on window focus).
 * `messagesRemaining` / `contactsRemaining` are `null` when unlimited (Pro) or not yet loaded.
 */
export function usePlanUsage() {
  const { workspaceId } = useWorkspace()
  const query = useQuery({
    queryKey: qk.plan(workspaceId),
    enabled: !!workspaceId,
    staleTime: 15_000,
    refetchOnWindowFocus: true,
    queryFn: ({ signal }) => api.getPlan(signal),
  })
  const usage = query.data
  const isTrial = usage?.plan === 'trial'
  return {
    ...query,
    usage,
    isTrial,
    isPro: usage?.plan === 'pro',
    messagesRemaining: usage ? remaining(usage.messages_used, usage.messages_limit) : null,
    contactsRemaining: usage ? remaining(usage.contacts_used, usage.contacts_limit) : null,
  }
}

/** Returns a function that marks plan usage stale (call after sends, imports, contact creates, launches). */
export function useInvalidatePlan() {
  const queryClient = useQueryClient()
  const { workspaceId } = useWorkspace()
  return useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: qk.plan(workspaceId) })
  }, [queryClient, workspaceId])
}
