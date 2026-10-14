import { useState } from 'react'
import { CheckCircle2, ExternalLink, Eye, EyeOff, Info, Loader2 } from 'lucide-react'

import { CopyButton } from '@/components/shared/CopyButton'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { config } from '@/config'
import { useWorkspace } from '@/hooks/useWorkspace'
import { SettingsSection } from './SettingsSection'

function ValueRow({ label, value, secret, hint }: { label: string; value: string | null; secret?: boolean; hint?: string }) {
  const [revealed, setRevealed] = useState(false)
  const shown = value && secret && !revealed ? '•'.repeat(Math.min(Math.max(value.length, 12), 32)) : value

  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium">{label}</p>
      <div className="flex items-stretch gap-2">
        <div className="flex min-h-11 min-w-0 flex-1 items-center rounded-lg border bg-muted/40 px-3 md:min-h-9">
          {value ? (
            <code className="block truncate font-mono text-[13px] select-all" title={secret && !revealed ? undefined : value}>
              {shown}
            </code>
          ) : (
            <Skeleton className="h-4 w-48" />
          )}
        </div>
        {secret && value ? (
          <Button type="button" variant="outline" size="icon" onClick={() => setRevealed((r) => !r)} aria-label={revealed ? 'Hide verify token' : 'Show verify token'}>
            {revealed ? <EyeOff /> : <Eye />}
          </Button>
        ) : null}
        {value ? <CopyButton value={value} aria-label={`Copy ${label.toLowerCase()}`} /> : null}
      </div>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  )
}

const FIELDS = [
  { name: 'messages', desc: 'Inbound messages and delivery/read statuses' },
  { name: 'message_template_status_update', desc: 'Template approvals, rejections and pauses' },
]

export function WebhookSettings() {
  const { whatsapp } = useWorkspace()
  const webhook = whatsapp.webhook
  const url = webhook?.url ?? `${config.apiUrl}/webhooks/whatsapp`

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-start">
      <SettingsSection title="Webhook" description="Meta sends inbound messages and delivery receipts to this URL.">
        <div className="space-y-5">
          {!webhook ? (
            <Alert className="border-info/30 bg-info/6">
              {whatsapp.isWaking || whatsapp.isLoading ? <Loader2 className="animate-spin text-info" /> : <Info className="text-info" />}
              <AlertDescription>
                {whatsapp.isWaking || whatsapp.isLoading
                  ? 'Connecting to server… the verify token appears once the API responds.'
                  : 'The server is unreachable right now, so the verify token can’t be shown. Try again shortly.'}
              </AlertDescription>
            </Alert>
          ) : null}
          <ValueRow label="Callback URL" value={url} />
          <ValueRow
            label="Verify token"
            value={webhook?.verifyToken ?? null}
            secret
            hint="Meta sends this token once when you save the webhook so the server can confirm it’s you."
          />
          <div className="rounded-lg border bg-muted/30 p-4">
            <p className="text-sm font-medium">Subscribe to these webhook fields</p>
            <ul className="mt-3 space-y-2.5">
              {FIELDS.map((f) => (
                <li key={f.name} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                  <div className="min-w-0">
                    <code className="font-mono text-[13px] font-medium break-all">{f.name}</code>
                    <p className="text-xs text-muted-foreground">{f.desc}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </SettingsSection>

      <aside className="rounded-xl border bg-gradient-to-b from-primary/5 to-transparent p-5 sm:p-6">
        <h3 className="text-sm font-semibold tracking-tight">Configure in Meta</h3>
        <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm text-muted-foreground marker:font-numeric marker:text-primary">
          <li>
            Open your app in{' '}
            <a href="https://developers.facebook.com/apps/" target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline-offset-4 hover:underline">
              Meta for Developers
            </a>
            .
          </li>
          <li>
            Go to <strong className="font-medium text-foreground">WhatsApp → Configuration</strong> and click <em>Edit</em> under Webhook.
          </li>
          <li>Paste the callback URL and verify token, then <em>Verify and save</em>.</li>
          <li>
            Under <em>Webhook fields</em>, click <em>Manage</em> and subscribe to <code className="font-mono text-[12px]">messages</code> and{' '}
            <code className="font-mono text-[12px]">message_template_status_update</code>.
          </li>
          <li>Send a WhatsApp message to your number — it should appear in the Inbox within seconds.</li>
        </ol>
        <p className="mt-4 text-xs text-muted-foreground">Connecting a number in the WhatsApp tab already subscribes your app to that business account.</p>
        <Button variant="outline" size="sm" className="mt-4" asChild>
          <a href="https://developers.facebook.com/docs/whatsapp/cloud-api/guides/set-up-webhooks" target="_blank" rel="noopener noreferrer">
            Webhook docs <ExternalLink />
          </a>
        </Button>
      </aside>
    </div>
  )
}
