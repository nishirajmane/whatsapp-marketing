import { useEffect } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  CloudOff,
  ExternalLink,
  Gauge,
  KeyRound,
  Link2,
  Loader2,
  ShieldCheck,
  Smartphone,
  Unplug,
} from 'lucide-react'
import { toast } from 'sonner'

import { RefreshCWIcon, useAnimatedIcon } from '@/components/animated-icons'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { CopyButton } from '@/components/shared/CopyButton'
import { PasswordInput } from '@/components/shared/PasswordInput'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { useWorkspace } from '@/hooks/useWorkspace'
import { api, getErrorMessage, type WhatsAppAccountResponse } from '@/lib/api'
import { formatTier } from '@/lib/constants'
import { formatDate, formatRelativeLong } from '@/lib/format'
import { formatPhone } from '@/lib/phone'
import { qk } from '@/lib/queryKeys'
import type { WhatsAppAccount } from '@/lib/types'
import { cn } from '@/lib/utils'

/** Meta's "no display-name review pending" values — not worth a badge. */
const NAME_STATUS_HIDDEN = new Set(['NONE', 'NON_EXISTS', 'AVAILABLE_WITHOUT_REVIEW'])
import { DetailItem, SettingsSection } from './SettingsSection'

function useWhatsAppCacheUpdate() {
  const queryClient = useQueryClient()
  const { workspaceId } = useWorkspace()
  return (account: WhatsAppAccount | null) => {
    queryClient.setQueryData<WhatsAppAccountResponse>(qk.whatsappAccount(workspaceId), (prev) => (prev ? { ...prev, account } : prev))
    queryClient.setQueryData(qk.whatsappAccountDb(workspaceId), account)
    void queryClient.invalidateQueries({ queryKey: qk.whatsappAccount(workspaceId) })
  }
}

// ───────────────────────── connected ─────────────────────────

const QUALITY_HINT: Record<string, string> = {
  GREEN: 'Great — customers engage with your messages.',
  YELLOW: 'Some users are blocking or reporting. Review your targeting.',
  RED: 'High block/report rate. Pause campaigns and improve relevance.',
}

function ConnectedCard({ account, readOnly, offline }: { account: WhatsAppAccount; readOnly: boolean; offline: boolean }) {
  const update = useWhatsAppCacheUpdate()
  const refreshIcon = useAnimatedIcon()

  const refresh = useMutation({
    mutationFn: api.whatsapp.refresh,
    onSuccess: ({ account }) => {
      update(account)
      toast.success('Connection details refreshed from Meta')
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const disconnect = useMutation({
    mutationFn: api.whatsapp.disconnect,
    onSuccess: () => {
      update(null)
      toast.success('WhatsApp number disconnected')
    },
  })

  const quality = (account.quality_rating ?? 'UNKNOWN').toUpperCase()
  const nameApproved = (account.name_status ?? '').toUpperCase() === 'APPROVED'
  const actionsDisabled = readOnly || offline

  return (
    <SettingsSection
      title="WhatsApp Business number"
      description="Your number is linked through the official WhatsApp Cloud API."
      actions={
        <>
          <Button
            variant="outline"
            onClick={() => refresh.mutate()}
            disabled={actionsDisabled || refresh.isPending}
            {...refreshIcon.handlers}
          >
            {refresh.isPending ? <Spinner /> : <RefreshCWIcon ref={refreshIcon.ref} size={16} className="flex items-center" />}
            Refresh
          </Button>
          <ConfirmDialog
            trigger={
              <Button variant="destructive" disabled={actionsDisabled}>
                <Unplug /> Disconnect
              </Button>
            }
            title="Disconnect this WhatsApp number?"
            description="Campaigns, the inbox and automations will stop sending until you connect a number again. Your contacts, templates and history are kept."
            confirmLabel="Disconnect"
            onConfirm={() => disconnect.mutateAsync()}
          />
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-4">
          <span className="relative flex size-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 text-primary ring-1 ring-primary/20">
            <Smartphone className="size-6" aria-hidden />
            <span className="absolute -right-1 -bottom-1 flex size-5 items-center justify-center rounded-full bg-success ring-3 ring-card">
              <BadgeCheck className="size-3.5 text-white" aria-hidden />
            </span>
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate text-lg font-semibold tracking-tight">{account.verified_name ?? 'WhatsApp Business'}</h3>
              <StatusBadge kind="whatsapp" status={account.status} size="sm" />
            </div>
            <p className="font-numeric text-sm text-muted-foreground">{formatPhone(account.display_phone_number) || account.phone_number_id}</p>
          </div>
        </div>

        {account.status === 'error' && account.last_error ? (
          <Alert variant="destructive" className="border-destructive/30 bg-destructive/5">
            <AlertTriangle />
            <AlertTitle>Meta reported a problem</AlertTitle>
            <AlertDescription>{account.last_error}</AlertDescription>
          </Alert>
        ) : null}

        {offline ? (
          <Alert className="border-warning/30 bg-warning/6">
            <CloudOff className="text-warning" />
            <AlertTitle>Server unreachable</AlertTitle>
            <AlertDescription>Showing the last saved status. Refresh and disconnect are available once the API responds.</AlertDescription>
          </Alert>
        ) : null}

        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <DetailItem label="Quality rating">
            <div className="flex flex-col gap-1">
              <StatusBadge kind="quality" status={quality} className="w-fit" />
              {QUALITY_HINT[quality] ? <span className="text-xs font-normal text-muted-foreground">{QUALITY_HINT[quality]}</span> : null}
            </div>
          </DetailItem>
          <DetailItem label="Messaging limit">
            <span className="flex items-center gap-1.5">
              <Gauge className="size-4 text-muted-foreground" aria-hidden />
              {account.messaging_limit_tier ? (
                formatTier(account.messaging_limit_tier)
              ) : (
                <a
                  href={`https://business.facebook.com/latest/whatsapp_manager/messaging_limits?asset_id=${account.waba_id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-normal text-primary underline-offset-4 hover:underline"
                >
                  View in WhatsApp Manager
                </a>
              )}
            </span>
          </DetailItem>
          <DetailItem label="Display name">
            <span className="flex items-center gap-1.5">
              {account.verified_name ? <span>{account.verified_name}</span> : null}
              {nameApproved ? (
                <StatusBadge kind="template" status="APPROVED" label="Approved" size="sm" />
              ) : account.name_status && !NAME_STATUS_HIDDEN.has(account.name_status.toUpperCase()) ? (
                <StatusBadge kind="template" status={account.name_status} size="sm" />
              ) : null}
            </span>
          </DetailItem>
          <DetailItem label="Connected">
            <span title={account.connected_at}>
              {formatDate(account.connected_at)} <span className="font-normal text-muted-foreground">· {formatRelativeLong(account.connected_at)}</span>
            </span>
          </DetailItem>
          <DetailItem label="Phone number ID">
            <span className="flex items-center justify-between gap-2">
              <code className="truncate font-mono text-[13px]">{account.phone_number_id}</code>
              <CopyButton value={account.phone_number_id} variant="ghost" size="icon-sm" aria-label="Copy phone number ID" />
            </span>
          </DetailItem>
          <DetailItem label="WhatsApp Business Account ID">
            <span className="flex items-center justify-between gap-2">
              <code className="truncate font-mono text-[13px]">{account.waba_id}</code>
              <CopyButton value={account.waba_id} variant="ghost" size="icon-sm" aria-label="Copy WABA ID" />
            </span>
          </DetailItem>
        </dl>
        {readOnly ? <p className="text-xs text-muted-foreground">Only workspace owners and admins can change the connection.</p> : null}
      </div>
    </SettingsSection>
  )
}

// ───────────────────────── connect form ─────────────────────────

function makeSchema(hasEnvToken: boolean) {
  return z.object({
    wabaId: z.string().trim().regex(/^\d{5,25}$/, 'WABA ID is a long number (digits only)'),
    phoneNumberId: z.string().trim().regex(/^\d{5,25}$/, 'Phone Number ID is a long number (digits only)'),
    accessToken: hasEnvToken
      ? z.string().trim()
      : z.string().trim().min(20, 'Paste the permanent access token from your System User'),
  })
}
type ConnectValues = { wabaId: string; phoneNumberId: string; accessToken: string }

function ConnectForm({ defaults, readOnly, offline, waking }: { defaults: WhatsAppAccountResponse['defaults'] | null; readOnly: boolean; offline: boolean; waking: boolean }) {
  const update = useWhatsAppCacheUpdate()
  const hasEnvToken = !!defaults?.hasEnvToken
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm<ConnectValues>({
    resolver: zodResolver(makeSchema(hasEnvToken)),
    defaultValues: { wabaId: defaults?.wabaId ?? '', phoneNumberId: defaults?.phoneNumberId ?? '', accessToken: '' },
  })

  // Prefill once defaults arrive (API may answer after a cold start).
  useEffect(() => {
    if (!defaults) return
    reset(
      (current) => ({
        wabaId: dirtyFields.wabaId ? current.wabaId : (defaults.wabaId ?? ''),
        phoneNumberId: dirtyFields.phoneNumberId ? current.phoneNumberId : (defaults.phoneNumberId ?? ''),
        accessToken: current.accessToken,
      }),
      { keepDirty: true },
    )
  }, [defaults?.wabaId, defaults?.phoneNumberId])

  const onSubmit = handleSubmit(async (v) => {
    try {
      const { account } = await api.whatsapp.connect({
        wabaId: v.wabaId.trim(),
        phoneNumberId: v.phoneNumberId.trim(),
        ...(v.accessToken?.trim() ? { accessToken: v.accessToken.trim() } : {}),
      })
      update(account)
      toast.success(`Connected ${account.verified_name ?? formatPhone(account.display_phone_number)}`)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not connect. Check the IDs and token.'))
    }
  })

  return (
    <SettingsSection
      title="Connect your WhatsApp number"
      description="We verify these details with Meta and subscribe your app to the account’s webhooks."
    >
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup className="gap-4">
          {readOnly ? (
            <Alert>
              <ShieldCheck />
              <AlertDescription>Only workspace owners and admins can connect a number.</AlertDescription>
            </Alert>
          ) : null}
          {(offline || waking) && !readOnly ? (
            <Alert className="border-info/30 bg-info/6">
              <Loader2 className="animate-spin text-info" />
              <AlertDescription>The server is waking up — the form will work as soon as it responds (up to a minute).</AlertDescription>
            </Alert>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={!!errors.wabaId}>
              <FieldLabel htmlFor="wabaId">WhatsApp Business Account ID</FieldLabel>
              <Input id="wabaId" inputMode="numeric" autoComplete="off" placeholder="e.g. 104512345678901" className="font-numeric" disabled={readOnly} aria-invalid={!!errors.wabaId} {...register('wabaId')} />
              <FieldError errors={[errors.wabaId]} />
            </Field>
            <Field data-invalid={!!errors.phoneNumberId}>
              <FieldLabel htmlFor="phoneNumberId">Phone Number ID</FieldLabel>
              <Input id="phoneNumberId" inputMode="numeric" autoComplete="off" placeholder="e.g. 112233445566778" className="font-numeric" disabled={readOnly} aria-invalid={!!errors.phoneNumberId} {...register('phoneNumberId')} />
              <FieldError errors={[errors.phoneNumberId]} />
            </Field>
          </div>
          <Field data-invalid={!!errors.accessToken}>
            <FieldLabel htmlFor="accessToken">
              Permanent access token {hasEnvToken ? <span className="font-normal text-muted-foreground">(optional)</span> : null}
            </FieldLabel>
            <PasswordInput id="accessToken" autoComplete="off" spellCheck={false} placeholder="EAAG…" className="font-mono" disabled={readOnly} aria-invalid={!!errors.accessToken} {...register('accessToken')} />
            {errors.accessToken ? (
              <FieldError errors={[errors.accessToken]} />
            ) : (
              <FieldDescription>
                {hasEnvToken
                  ? 'Leave blank to use the access token already configured on the server.'
                  : 'Stored encrypted (AES-256) on the server and never shown in the browser again.'}
              </FieldDescription>
            )}
          </Field>
          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <KeyRound className="size-3.5" aria-hidden /> Tokens are encrypted at rest.
            </p>
            <Button type="submit" disabled={readOnly || isSubmitting}>
              {isSubmitting ? <Spinner /> : <Link2 />}
              {isSubmitting ? 'Verifying with Meta…' : 'Connect number'}
            </Button>
          </div>
        </FieldGroup>
      </form>
    </SettingsSection>
  )
}

const STEPS: { title: string; body: React.ReactNode }[] = [
  {
    title: 'Open WhatsApp Manager',
    body: (
      <>
        In{' '}
        <a href="https://business.facebook.com/wa/manage/home/" target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline-offset-4 hover:underline">
          Meta Business Suite → WhatsApp Manager
        </a>
        , add and verify your business phone number.
      </>
    ),
  },
  {
    title: 'Copy the two IDs',
    body: (
      <>
        In your Meta app → <strong className="font-medium text-foreground">WhatsApp → API Setup</strong>, copy the <em>Phone number ID</em> and the{' '}
        <em>WhatsApp Business Account ID</em>.
      </>
    ),
  },
  {
    title: 'Create a System User',
    body: (
      <>
        <strong className="font-medium text-foreground">Business Settings → Users → System users</strong> → add an <em>Admin</em> system user and assign it
        your app and WhatsApp account (full control).
      </>
    ),
  },
  {
    title: 'Generate a permanent token',
    body: (
      <>
        Click <em>Generate token</em>, choose your app, set expiry to <em>Never</em> and tick{' '}
        <code className="rounded bg-muted px-1 font-mono text-[12px]">whatsapp_business_messaging</code> and{' '}
        <code className="rounded bg-muted px-1 font-mono text-[12px]">whatsapp_business_management</code>.
      </>
    ),
  },
  { title: 'Paste & connect', body: <>Paste the IDs and token here, then configure the webhook so replies and delivery receipts arrive.</> },
]

function SetupGuide({ onGoToWebhook }: { onGoToWebhook: () => void }) {
  return (
    <aside className="rounded-xl border bg-gradient-to-b from-primary/5 to-transparent p-5 sm:p-6">
      <h3 className="text-sm font-semibold tracking-tight">How to get these details</h3>
      <p className="mt-1 text-xs text-muted-foreground">About 5 minutes in Meta Business Suite.</p>
      <ol className="relative mt-5 space-y-5">
        <span aria-hidden className="absolute top-2 bottom-2 left-[13px] w-px bg-border" />
        {STEPS.map((s, i) => (
          <li key={s.title} className="relative flex gap-3.5">
            <span className="relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full border bg-card font-numeric text-xs font-semibold text-primary shadow-xs">
              {i + 1}
            </span>
            <div className="min-w-0 pt-0.5">
              <p className="text-sm font-medium">{s.title}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-6 flex flex-wrap gap-2">
        <Button variant="outline" size="sm" asChild>
          <a href="https://developers.facebook.com/docs/whatsapp/cloud-api/get-started" target="_blank" rel="noopener noreferrer">
            Meta guide <ExternalLink />
          </a>
        </Button>
        <Button variant="ghost" size="sm" onClick={onGoToWebhook}>
          Webhook setup <ArrowRight />
        </Button>
      </div>
    </aside>
  )
}

// ───────────────────────── tab ─────────────────────────

export function WhatsAppSettings({ onGoToWebhook }: { onGoToWebhook: () => void }) {
  const { whatsapp, canManage } = useWorkspace()

  if (whatsapp.isLoading) {
    return (
      <div className="space-y-4">
        {whatsapp.isWaking ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Connecting to server… this can take up to a minute on the first request.
          </p>
        ) : null}
        <Skeleton className="h-56 w-full rounded-xl" />
      </div>
    )
  }

  if (whatsapp.account && whatsapp.account.status !== 'disconnected') {
    return (
      <div className="space-y-6">
        <ConnectedCard account={whatsapp.account} readOnly={!canManage} offline={whatsapp.source !== 'api'} />
        {whatsapp.account.status === 'error' ? (
          <div className={cn('grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-start')}>
            <ConnectForm defaults={whatsapp.defaults} readOnly={!canManage} offline={whatsapp.isOffline} waking={whatsapp.isWaking} />
            <SetupGuide onGoToWebhook={onGoToWebhook} />
          </div>
        ) : null}
      </div>
    )
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-start">
      <ConnectForm defaults={whatsapp.defaults} readOnly={!canManage} offline={whatsapp.isOffline} waking={whatsapp.isWaking} />
      <SetupGuide onGoToWebhook={onGoToWebhook} />
    </div>
  )
}
