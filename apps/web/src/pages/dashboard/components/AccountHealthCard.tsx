import { Link } from 'react-router'
import { AlertTriangle, BadgeCheck, Gauge, Plug, ShieldCheck, Smartphone } from 'lucide-react'

import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useWorkspace } from '@/hooks/useWorkspace'
import { formatTier } from '@/lib/constants'
import { formatRelative } from '@/lib/format'
import { formatPhone } from '@/lib/phone'

const QUALITY_COPY: Record<string, string> = {
  GREEN: 'Customers engage well with your messages.',
  YELLOW: 'Some users block or report — review targeting.',
  RED: 'High block rate. Pause campaigns and improve relevance.',
}

export function AccountHealthCard() {
  const { whatsapp, canManage } = useWorkspace()
  const account = whatsapp.account

  return (
    <section className="rounded-xl border bg-card p-5 shadow-xs" aria-labelledby="health-title">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 id="health-title" className="text-base font-semibold tracking-tight">
          WhatsApp health
        </h2>
        {account ? <StatusBadge kind="whatsapp" status={account.status} size="sm" /> : null}
      </div>

      {whatsapp.isLoading ? (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <Skeleton className="size-11 rounded-xl" />
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3.5 w-24" />
            </div>
          </div>
          <Skeleton className="h-16 w-full rounded-lg" />
        </div>
      ) : !account ? (
        <div className="flex flex-col items-start gap-3">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
              <Smartphone className="size-5" aria-hidden />
            </span>
            <p className="text-sm text-muted-foreground">No WhatsApp number connected yet.</p>
          </div>
          {canManage ? (
            <Button asChild size="sm">
              <Link to="/settings?tab=whatsapp">
                <Plug /> Connect WhatsApp
              </Link>
            </Button>
          ) : (
            <p className="text-xs text-muted-foreground">Ask a workspace owner or admin to connect it.</p>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <span className="relative flex size-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 text-primary ring-1 ring-primary/20">
              <Smartphone className="size-5" aria-hidden />
              {account.status === 'connected' ? (
                <span className="absolute -right-1 -bottom-1 flex size-4.5 items-center justify-center rounded-full bg-success ring-2 ring-card">
                  <BadgeCheck className="size-3 text-white" aria-hidden />
                </span>
              ) : null}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{account.verified_name ?? 'WhatsApp Business'}</p>
              <p className="truncate font-numeric text-xs text-muted-foreground">
                {formatPhone(account.display_phone_number) || account.phone_number_id}
              </p>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-2">
            <div className="rounded-lg border bg-background/60 p-3">
              <dt className="mb-1 flex items-center gap-1 text-xs text-muted-foreground">
                <ShieldCheck className="size-3.5" aria-hidden /> Quality
              </dt>
              <dd>
                <StatusBadge kind="quality" status={(account.quality_rating ?? 'UNKNOWN').toUpperCase()} size="sm" />
              </dd>
            </div>
            <div className="rounded-lg border bg-background/60 p-3">
              <dt className="mb-1 flex items-center gap-1 text-xs text-muted-foreground">
                <Gauge className="size-3.5" aria-hidden /> Messaging tier
              </dt>
              <dd className="text-sm font-medium">{formatTier(account.messaging_limit_tier).replace(' conversations / 24h', ' / 24h')}</dd>
            </div>
          </dl>
          {account.status === 'error' && account.last_error ? (
            <p className="flex items-start gap-2 rounded-lg bg-destructive/8 p-2.5 text-xs text-destructive">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              {account.last_error}
            </p>
          ) : QUALITY_COPY[(account.quality_rating ?? '').toUpperCase()] ? (
            <p className="text-xs text-muted-foreground">{QUALITY_COPY[(account.quality_rating ?? '').toUpperCase()]}</p>
          ) : null}
          <p className="text-[11px] text-muted-foreground">
            Updated {formatRelative(account.updated_at)}
            {whatsapp.isOffline ? ' · server offline, showing last saved status' : ''}
          </p>
        </div>
      )}
    </section>
  )
}
