import { Suspense, useEffect } from 'react'
import { Outlet, useLocation } from 'react-router'
import { Loader2, LogOut, RotateCcw, ServerCog } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'

import { ErrorBoundary } from '@/components/system/ErrorBoundary'
import { FullPageLoader } from '@/components/system/FullPageLoader'
import { PageSkeleton } from '@/components/system/PageSkeleton'
import { Button } from '@/components/ui/button'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { useAuth } from '@/hooks/useAuth'
import { useInboxUnread } from '@/hooks/useInboxUnread'
import { useRouteHandle } from '@/hooks/useRouteHandle'
import { useWorkspace } from '@/hooks/useWorkspace'
import { getErrorMessage } from '@/lib/api'
import { cn } from '@/lib/utils'
import { WorkspaceProvider } from '@/providers/WorkspaceProvider'
import { AppSidebar } from './AppSidebar'
import { MobileTabBar } from './MobileTabBar'
import { PlanBanner } from './PlanBanner'
import { TopBar } from './TopBar'

function readSidebarCookie(): boolean {
  const m = document.cookie.match(/(?:^|;\s*)sidebar_state=(true|false)/)
  return m ? m[1] === 'true' : true
}

/** Subtle notice while the Render free-tier API cold-starts. */
function WakingBanner() {
  const { whatsapp } = useWorkspace()
  return (
    <AnimatePresence>
      {whatsapp.isWaking ? (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          className="overflow-hidden border-b bg-info/6"
          role="status"
        >
          <p className="flex items-center justify-center gap-2 px-4 py-1.5 text-center text-xs text-muted-foreground">
            <Loader2 className="size-3.5 shrink-0 animate-spin text-info" aria-hidden />
            Connecting to server… the API is waking up, this can take up to a minute.
          </p>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}

function WorkspaceErrorScreen({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { signOut } = useAuth()
  return (
    <div className="flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border bg-card p-6 text-center shadow-lg">
        <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-warning/12 text-warning">
          <ServerCog className="size-6" aria-hidden />
        </span>
        <h1 className="mt-4 text-lg font-semibold">{error ? 'Couldn’t load your workspace' : 'No workspace found'}</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {error
            ? getErrorMessage(error)
            : 'Your account isn’t a member of any workspace yet. If you just signed up, wait a moment and retry.'}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Button onClick={onRetry}>
            <RotateCcw /> Retry
          </Button>
          <Button variant="outline" onClick={() => void signOut()}>
            <LogOut /> Sign out
          </Button>
        </div>
      </div>
    </div>
  )
}

function ShellLayout() {
  const { workspace, isLoading, error, refresh } = useWorkspace()
  const unread = useInboxUnread()
  const handle = useRouteHandle()
  const { pathname } = useLocation()

  useEffect(() => {
    document.title = handle?.title ? `${handle.title} · Nudge` : 'Nudge — WhatsApp Marketing'
  }, [handle?.title])

  // Scroll to top on navigation (not for full-bleed pages that manage their own scroll).
  useEffect(() => {
    if (!handle?.fullBleed) window.scrollTo({ top: 0 })
  }, [pathname, handle?.fullBleed])

  if (isLoading) return <FullPageLoader message="Loading your workspace…" />
  if (error || !workspace) return <WorkspaceErrorScreen error={error} onRetry={() => void refresh()} />

  const fullBleed = !!handle?.fullBleed
  const hideTabBar = !!handle?.hideMobileTabBar

  return (
    <SidebarProvider defaultOpen={readSidebarCookie()}>
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <AppSidebar unread={unread} />
      <SidebarInset
        className={cn(
          'min-w-0 md:border md:shadow-sm',
          fullBleed && 'h-dvh overflow-hidden md:h-[calc(100svh-1rem)]',
        )}
      >
        <TopBar />
        <WakingBanner />
        <PlanBanner />
        <main
          id="main"
          className={cn(
            'flex min-w-0 flex-1 flex-col',
            fullBleed
              ? cn('min-h-0 overflow-hidden', !hideTabBar && 'max-md:pb-[calc(4.25rem+env(safe-area-inset-bottom))]')
              : cn(
                  'px-4 pt-5 sm:px-6 md:pt-6 md:pb-10 lg:px-8',
                  hideTabBar ? 'pb-[calc(1.5rem+env(safe-area-inset-bottom))]' : 'pb-[calc(5.5rem+env(safe-area-inset-bottom))]',
                ),
          )}
        >
          <ErrorBoundary resetKey={pathname}>
            <Suspense fallback={fullBleed ? <div className="p-6"><PageSkeleton /></div> : <PageSkeleton />}>
              {fullBleed ? (
                <Outlet />
              ) : (
                <div className="mx-auto w-full max-w-7xl animate-in fade-in-0 duration-300">
                  <Outlet />
                </div>
              )}
            </Suspense>
          </ErrorBoundary>
        </main>
      </SidebarInset>
      {hideTabBar ? null : <MobileTabBar unread={unread} />}
    </SidebarProvider>
  )
}

/**
 * Authenticated app shell: loads the workspace, then renders sidebar (desktop),
 * top bar, routed page (lazy, error-bounded) and the mobile tab bar.
 */
export function AppShell() {
  return (
    <WorkspaceProvider>
      <ShellLayout />
    </WorkspaceProvider>
  )
}
