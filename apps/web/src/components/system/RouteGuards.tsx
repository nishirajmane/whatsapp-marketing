import { Navigate, Outlet, useLocation } from 'react-router'

import { useAuth } from '@/hooks/useAuth'
import { FullPageLoader } from './FullPageLoader'

/** Only allow a same-origin, path-only `next` target. */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith('/') || next.startsWith('//')) return '/'
  if (/^\/(login|signup|forgot-password|reset-password)/.test(next)) return '/'
  return next
}

/** Redirects to /login?next=… when there is no session. */
export function RequireAuth() {
  const { session, loading, isRecovery } = useAuth()
  const location = useLocation()

  if (loading) return <FullPageLoader />
  if (!session) {
    const next = location.pathname + location.search
    return <Navigate to={next === '/' ? '/login' : `/login?next=${encodeURIComponent(next)}`} replace />
  }
  // Recovery sessions must set a new password first.
  if (isRecovery) return <Navigate to="/reset-password" replace />
  return <Outlet />
}

/** Auth pages: bounce signed-in users to `next` (or the dashboard). */
export function GuestOnly() {
  const { session, loading, isRecovery } = useAuth()
  const location = useLocation()

  if (loading) return <FullPageLoader />
  if (session && !isRecovery) {
    const next = new URLSearchParams(location.search).get('next')
    return <Navigate to={safeNext(next)} replace />
  }
  return <Outlet />
}
