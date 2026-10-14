/**
 * React contexts live here (separate from provider components so Fast Refresh
 * works). Consume them through the hooks in `src/hooks/`.
 */
import { createContext } from 'react'
import type { Session, User } from '@supabase/supabase-js'

import type { WhatsAppAccountResponse } from '@/lib/api'
import type { WhatsAppAccount, Workspace, WorkspaceRole } from '@/lib/types'

// ───────── theme ─────────
export type Theme = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'
export type ThemeContextValue = {
  theme: Theme
  resolvedTheme: ResolvedTheme
  setTheme: (theme: Theme) => void
}
export const ThemeContext = createContext<ThemeContextValue | null>(null)

// ───────── auth ─────────
export type SignUpInput = { email: string; password: string; fullName: string; workspaceName: string }
export type AuthContextValue = {
  session: Session | null
  user: User | null
  /** true until the initial session has been restored */
  loading: boolean
  /** true while the current session came from a password-recovery link */
  isRecovery: boolean
  signIn: (email: string, password: string) => Promise<void>
  /** Returns `needsConfirmation: true` when email confirmation is enabled. */
  signUp: (input: SignUpInput) => Promise<{ needsConfirmation: boolean }>
  signOut: () => Promise<void>
  resetPassword: (email: string) => Promise<void>
  updatePassword: (password: string) => Promise<void>
}
export const AuthContext = createContext<AuthContextValue | null>(null)

// ───────── workspace ─────────
export type WhatsAppState = {
  /** Connected account (null = not connected or unknown yet). */
  account: WhatsAppAccount | null
  /** true when account exists and status === 'connected' */
  isConnected: boolean
  webhook: WhatsAppAccountResponse['webhook'] | null
  defaults: WhatsAppAccountResponse['defaults'] | null
  /** first load in progress */
  isLoading: boolean
  /** API is slow / cold-starting (Render free tier) — show a subtle hint */
  isWaking: boolean
  /** API unreachable; `account` came from the DB fallback (read-only) */
  isOffline: boolean
  /** 'api' = full response, 'db' = fallback from Supabase, null = nothing yet */
  source: 'api' | 'db' | null
  error: unknown
  refetch: () => Promise<unknown>
}

export type WorkspaceContextValue = {
  workspace: Workspace | null
  workspaceId: string | null
  role: WorkspaceRole | null
  /** owner or admin */
  canManage: boolean
  isLoading: boolean
  error: unknown
  refresh: () => Promise<unknown>
  whatsapp: WhatsAppState
}
export const WorkspaceContext = createContext<WorkspaceContextValue | null>(null)
