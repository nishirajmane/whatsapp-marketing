import { useContext } from 'react'

import { WorkspaceContext } from '@/providers/contexts'

/**
 * Current workspace, role, and WhatsApp connection state.
 * Only available inside the authenticated app shell.
 *
 * @example
 * const { workspaceId, canManage, whatsapp } = useWorkspace()
 * if (!whatsapp.isConnected) …
 */
export function useWorkspace() {
  const ctx = useContext(WorkspaceContext)
  if (!ctx) throw new Error('useWorkspace must be used inside <WorkspaceProvider>')
  return ctx
}

/**
 * Non-null workspace id. The app shell only renders pages once the workspace
 * has loaded, so inside pages this never throws.
 */
export function useWorkspaceId(): string {
  const { workspaceId } = useWorkspace()
  if (!workspaceId) throw new Error('Workspace not loaded yet')
  return workspaceId
}
