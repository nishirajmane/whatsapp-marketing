import { Link } from 'react-router'
import { Loader2, PlugZap } from 'lucide-react'

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useWorkspace } from '@/hooks/useWorkspace'
import { formatPhone } from '@/lib/phone'
import { cn } from '@/lib/utils'

/**
 * WhatsApp connection status pill for the top bar.
 * Connected · +91 98765 43210 / Not connected → /settings?tab=whatsapp.
 * `compact` renders only the dot + short label (mobile).
 */
export function ConnectionPill({ compact = false, className }: { compact?: boolean; className?: string }) {
  const { whatsapp } = useWorkspace()
  const { account, isConnected, isLoading, isWaking, isOffline } = whatsapp

  let tone: 'success' | 'warning' | 'destructive' | 'muted' = 'muted'
  let label = 'Not connected'
  let detail = 'Connect your WhatsApp Business number'
  if (isLoading) {
    label = isWaking ? 'Connecting to server…' : 'Checking…'
    detail = isWaking ? 'The API is waking up (free tier cold start). This can take up to a minute.' : 'Checking WhatsApp connection'
  } else if (isConnected && account) {
    tone = 'success'
    label = account.display_phone_number ? formatPhone(account.display_phone_number) : 'Connected'
    detail = `${account.verified_name ?? 'WhatsApp'} · connected${isOffline ? ' (server offline — showing cached status)' : ''}`
  } else if (account?.status === 'error') {
    tone = 'destructive'
    label = 'Connection error'
    detail = account.last_error ?? 'Reconnect your number in Settings'
  } else if (isOffline) {
    tone = 'warning'
    label = 'Server offline'
    detail = 'Could not reach the API. Retrying in the background.'
  }

  const dot = {
    success: 'bg-success',
    warning: 'bg-warning',
    destructive: 'bg-destructive',
    muted: 'bg-muted-foreground/50',
  }[tone]

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link
          to="/settings?tab=whatsapp"
          className={cn(
            'group inline-flex h-9 max-w-[300px] items-center gap-2 whitespace-nowrap rounded-full border bg-background px-3 text-xs font-medium shadow-xs transition-colors hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-input/30',
            compact && 'h-9 max-w-[150px] px-2.5',
            className,
          )}
          aria-label={`WhatsApp: ${label}. ${detail}`}
        >
          {isLoading ? (
            <Loader2 className="size-3.5 shrink-0 animate-spin text-muted-foreground" aria-hidden />
          ) : tone === 'muted' ? (
            <PlugZap className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          ) : (
            <span className="relative flex size-2 shrink-0" aria-hidden>
              {tone === 'success' ? <span className={cn('absolute inline-flex size-full animate-ping rounded-full opacity-40 [animation-duration:2.5s]', dot)} /> : null}
              <span className={cn('relative inline-flex size-2 rounded-full', dot)} />
            </span>
          )}
          {!compact && tone === 'success' ? <span className="text-muted-foreground max-lg:hidden">Connected ·</span> : null}
          <span className={cn('truncate', tone === 'success' && 'font-numeric', compact && tone !== 'success' && 'max-sm:hidden')}>{label}</span>
        </Link>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="max-w-64">
        {detail}
      </TooltipContent>
    </Tooltip>
  )
}
