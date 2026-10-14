import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'

import { useAuth } from '@/hooks/useAuth'
import { api, ApiError, getApiWorkspaceId, isColdStartError, setApiWorkspaceId } from '@/lib/api'
import { qk } from '@/lib/queryKeys'
import { supabase } from '@/lib/supabase'
import { WHATSAPP_ACCOUNT_COLUMNS, type WhatsAppAccount, type Workspace, type WorkspaceRole } from '@/lib/types'
import { WorkspaceContext, type WorkspaceContextValue } from './contexts'

const WAKING_AFTER_MS = 3500

/**
 * Loads the signed-in user's workspace (first membership) and the WhatsApp
 * connection (via API, with a read-only Supabase fallback while the API is
 * cold-starting or unreachable).
 */
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const userId = user?.id

  const membership = useQuery({
    queryKey: qk.membership(userId),
    enabled: !!userId,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('workspace_members')
        .select('role, created_at, workspace:workspaces(*)')
        .eq('user_id', userId!)
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle()
      if (error) throw error
      if (!data?.workspace) return null
      return { role: data.role as WorkspaceRole, workspace: data.workspace as Workspace }
    },
  })

  const workspace = membership.data?.workspace ?? null
  const workspaceId = workspace?.id ?? null
  const role = membership.data?.role ?? null

  // Set synchronously so child queries fired during the same commit already send the header.
  if (getApiWorkspaceId() !== workspaceId) setApiWorkspaceId(workspaceId)

  const wa = useQuery({
    queryKey: qk.whatsappAccount(workspaceId),
    enabled: !!workspaceId,
    staleTime: 60_000,
    retry: (count, error) => {
      if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false
      return count < 4
    },
    retryDelay: (attempt) => Math.min(2000 * 2 ** attempt, 15_000),
    queryFn: ({ signal }) => api.whatsapp.getAccount(signal),
  })

  // Is the API slow (cold start)? Flip after a few seconds of fetching without data.
  const [slow, setSlow] = useState(false)
  const pending = wa.isFetching && !wa.data
  useEffect(() => {
    if (!pending) {
      setSlow(false)
      return
    }
    const t = setTimeout(() => setSlow(true), WAKING_AFTER_MS)
    return () => clearTimeout(t)
  }, [pending])

  const apiUnavailable = (!wa.data && (slow || (wa.isError && isColdStartError(wa.error)))) || (wa.isError && !wa.data)

  // Read-only fallback straight from the DB (explicit columns — token column is not granted).
  const waDb = useQuery({
    queryKey: qk.whatsappAccountDb(workspaceId),
    enabled: !!workspaceId && apiUnavailable,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('whatsapp_accounts')
        .select(WHATSAPP_ACCOUNT_COLUMNS)
        .eq('workspace_id', workspaceId!)
        .maybeSingle()
      if (error) throw error
      return (data as WhatsAppAccount | null) ?? null
    },
  })

  const value = useMemo<WorkspaceContextValue>(() => {
    const fromApi = wa.data
    const account: WhatsAppAccount | null = fromApi ? fromApi.account : (waDb.data ?? null)
    return {
      workspace,
      workspaceId,
      role,
      canManage: role === 'owner' || role === 'admin',
      isLoading: membership.isLoading,
      error: membership.error,
      refresh: () => membership.refetch(),
      whatsapp: {
        account,
        isConnected: !!account && account.status === 'connected',
        webhook: fromApi?.webhook ?? null,
        defaults: fromApi?.defaults ?? null,
        isLoading: !fromApi && !waDb.data && (wa.isLoading || waDb.isLoading),
        isWaking: !fromApi && slow && wa.isFetching,
        isOffline: !fromApi && wa.isError,
        source: fromApi ? 'api' : waDb.data !== undefined ? 'db' : null,
        error: wa.error,
        refetch: () => wa.refetch(),
      },
    }
  }, [workspace, workspaceId, role, membership, wa, waDb, slow])

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
}
