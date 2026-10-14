import { useContext } from 'react'

import { AuthContext } from '@/providers/contexts'

/** Session, user and auth actions (signIn, signUp, signOut, resetPassword, updatePassword). */
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
