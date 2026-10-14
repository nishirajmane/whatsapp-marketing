import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { AlertTriangle, Plug, Smartphone } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useWorkspace } from '@/hooks/useWorkspace'
import { cn } from '@/lib/utils'
import { EmptyState } from './EmptyState'

export type ConnectionGateProps = {
  children: ReactNode
  /**
   * 'block' (default): replace children with a CTA when not connected.
   * 'banner': render children with a warning banner above them.
   */
  mode?: 'block' | 'banner'
  /** What the user is trying to do, e.g. "send campaigns". */
  feature?: string
  className?: string
}

/**
 * Wraps content that needs a connected WhatsApp number.
 * While the API is waking up it trusts the DB fallback, so it never flashes a false CTA.
 *
 * @example
 * <ConnectionGate feature="launch campaigns"><CampaignWizard /></ConnectionGate>
 */
export function ConnectionGate({ children, mode = 'block', feature = 'use this feature', className }: ConnectionGateProps) {
  const { whatsapp, canManage } = useWorkspace()

  if (whatsapp.isLoading) {
    return mode === 'banner' ? (
      <>{children}</>
    ) : (
      <div className={cn('space-y-3', className)}>
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    )
  }

  if (whatsapp.isConnected) return <>{children}</>

  const errored = whatsapp.account?.status === 'error'
  const title = errored ? 'WhatsApp connection needs attention' : 'Connect your WhatsApp number'
  const description = errored
    ? `Meta rejected the last request${whatsapp.account?.last_error ? `: ${whatsapp.account.last_error}` : ''}. Reconnect to ${feature}.`
    : `Link your WhatsApp Business number to ${feature}. It takes about two minutes.`
  const cta = (
    <Button asChild>
      <Link to="/settings?tab=whatsapp">
        <Plug /> {errored ? 'Fix connection' : 'Connect WhatsApp'}
      </Link>
    </Button>
  )

  if (mode === 'banner') {
    return (
      <>
        <div
          role="status"
          className={cn(
            'mb-4 flex flex-col gap-3 rounded-xl border border-warning/30 bg-warning/8 p-4 sm:flex-row sm:items-center',
            className,
          )}
        >
          <AlertTriangle className="size-5 shrink-0 text-warning" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">{title}</p>
            <p className="text-sm text-muted-foreground">{description}</p>
          </div>
          {canManage ? cta : null}
        </div>
        {children}
      </>
    )
  }

  return (
    <EmptyState
      className={className}
      icon={Smartphone}
      title={title}
      description={canManage ? description : `${description} Ask a workspace owner or admin to connect it.`}
      action={canManage ? cta : null}
      size="lg"
    />
  )
}
