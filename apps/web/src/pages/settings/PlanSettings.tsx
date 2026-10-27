import { useState } from 'react'
import { Link } from 'react-router'
import { AlertTriangle, Check, Crown, Mail, RotateCcw, Sparkles } from 'lucide-react'

import { ResponsiveDialog } from '@/components/shared/ResponsiveDialog'
import { UsageMeter } from '@/components/shared/UsageMeter'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { usePlanUsage } from '@/hooks/usePlanUsage'
import { getErrorMessage } from '@/lib/api'
import { UPGRADE_EMAIL, UPGRADE_MAILTO } from '@/lib/plan'
import { cn } from '@/lib/utils'
import { SettingsSection } from './SettingsSection'

const CORE = ['Campaigns with scheduling & personalisation', 'Shared inbox', 'Templates (create & sync)', 'Automations & opt-in/out keywords', 'CSV import & export']

const PLANS = [
  {
    id: 'trial',
    name: 'Free trial',
    price: '$0',
    cadence: 'to try Nudge',
    features: ['100 messages (lifetime)', '50 contacts', ...CORE],
  },
  {
    id: 'pro',
    name: 'Pro',
    price: '$50',
    cadence: 'per month',
    features: ['Unlimited messages & campaigns', 'Unlimited contacts', ...CORE, 'Priority support'],
  },
] as const

export function PlanSettings() {
  const { usage, isLoading, isError, error, refetch, isTrial } = usePlanUsage()
  const [upgradeOpen, setUpgradeOpen] = useState(false)

  if (isLoading) {
    return (
      <div className="space-y-6" aria-busy="true">
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
    )
  }

  if (isError || !usage) {
    return (
      <Alert variant="destructive">
        <AlertTriangle />
        <AlertTitle>Couldn’t load your plan</AlertTitle>
        <AlertDescription className="flex flex-col items-start gap-2">
          {getErrorMessage(error)}
          <Button size="sm" variant="outline" onClick={() => void refetch()}>
            <RotateCcw /> Retry
          </Button>
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <div className="space-y-6">
      <SettingsSection
        title={
          <span className="flex items-center gap-2">
            Current plan
            <Badge variant={isTrial ? 'secondary' : 'default'}>{isTrial ? 'Free trial' : 'Pro'}</Badge>
          </span>
        }
        description={
          isTrial
            ? 'Your trial includes 100 messages and 50 contacts. Upgrade any time to remove the limits.'
            : 'Unlimited messages, contacts and campaigns. Meta’s per-message fees are billed by Meta separately.'
        }
        actions={
          isTrial ? (
            <Button onClick={() => setUpgradeOpen(true)}>
              <Sparkles /> Upgrade to Pro
            </Button>
          ) : null
        }
      >
        <div className="grid gap-6 sm:grid-cols-2">
          <UsageMeter label="Messages sent" used={usage.messages_used} limit={usage.messages_limit} unit="sent" />
          <UsageMeter label="Contacts" used={usage.contacts_used} limit={usage.contacts_limit} unit="contacts" />
        </div>
      </SettingsSection>

      <SettingsSection title="Compare plans" description="Meta charges its own per-message conversation fees directly; they are not part of Nudge pricing.">
        <div className="grid gap-4 md:grid-cols-2">
          {PLANS.map((p) => {
            const current = p.id === usage.plan
            return (
              <div key={p.id} className={cn('flex flex-col rounded-xl border p-5', current ? 'border-primary border-2' : 'bg-background/60')}>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-base font-semibold">
                    {p.id === 'pro' ? <Crown className="size-4" aria-hidden /> : null}
                    {p.name}
                  </h3>
                  {current ? <Badge variant="outline">Current plan</Badge> : null}
                </div>
                <p className="mt-3 flex items-baseline gap-1.5">
                  <span className="text-3xl font-semibold tracking-tight">{p.price}</span>
                  <span className="text-sm text-muted-foreground">{p.cadence}</span>
                </p>
                <ul className="mt-4 flex-1 space-y-2 text-sm">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary-ink" aria-hidden />
                      {f}
                    </li>
                  ))}
                </ul>
                {p.id === 'pro' && isTrial ? (
                  <Button className="mt-5 w-full" onClick={() => setUpgradeOpen(true)}>
                    <Sparkles /> Upgrade to Pro
                  </Button>
                ) : null}
              </div>
            )
          })}
        </div>
      </SettingsSection>

      <ResponsiveDialog
        open={upgradeOpen}
        onOpenChange={setUpgradeOpen}
        title="Upgrade to Pro"
        description="Try the test checkout, or email us to upgrade manually."
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setUpgradeOpen(false)}>
              Close
            </Button>
            <Button variant="outline" asChild>
              <a href={UPGRADE_MAILTO}>
                <Mail /> Email us
              </a>
            </Button>
            <Button asChild>
              <Link to="/checkout">Continue to checkout</Link>
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted-foreground">
          The checkout here is a test screen, so nothing is charged yet. To upgrade for real, email <span className="font-medium text-foreground">{UPGRADE_EMAIL}</span> and we’ll upgrade your workspace to Pro ($50/month) manually.
        </p>
      </ResponsiveDialog>
    </div>
  )
}
