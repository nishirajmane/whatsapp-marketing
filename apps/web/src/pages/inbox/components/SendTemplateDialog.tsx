import { useInvalidatePlan } from '@/hooks/usePlanUsage'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, FileText, RotateCcw, Search, Send, ShieldOff } from 'lucide-react'
import { toast } from 'sonner'

import { EmptyState } from '@/components/shared/EmptyState'
import { ResponsiveDialog } from '@/components/shared/ResponsiveDialog'
import { StatusBadge } from '@/components/shared/StatusBadge'
import {
  cleanMapping,
  MappedTemplatePreview,
  mappingErrors,
  mappingForTemplate,
  VariableMappingEditor,
} from '@/components/shared/VariableMappingEditor'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { useApprovedTemplates } from '@/hooks/useApprovedTemplates'
import { useWorkspace, useWorkspaceId } from '@/hooks/useWorkspace'
import { api, getErrorMessage } from '@/lib/api'
import { templatePreviewText } from '@/lib/templates'
import type { ContactWithTags, Template, VariableMapping } from '@/lib/types'
import { cn } from '@/lib/utils'
import { toastSendError } from '../sendErrors'
import { patchConversationCaches, useMessageCache } from '../useInbox'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  conversationId: string
  contact: ContactWithTags
}

export function TemplatePickerList({
  templates,
  onPick,
  selectedId,
}: {
  templates: Template[]
  onPick: (t: Template) => void
  selectedId?: string | null
}) {
  const [q, setQ] = useState('')
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    return term ? templates.filter((t) => t.name.toLowerCase().includes(term) || templatePreviewText(t.components, 400).toLowerCase().includes(term)) : templates
  }, [q, templates])

  return (
    <div className="space-y-3">
      {templates.length > 5 ? (
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search templates…" className="pl-9" aria-label="Search templates" />
        </div>
      ) : null}
      <ul className="grid gap-2 sm:grid-cols-2" role="listbox" aria-label="Approved templates">
        {filtered.map((t) => (
          <li key={t.id}>
            <button
              type="button"
              role="option"
              aria-selected={selectedId === t.id}
              onClick={() => onPick(t)}
              className={cn(
                'flex h-full w-full flex-col gap-1.5 rounded-xl border bg-card p-3 text-left transition-colors hover:border-primary/40 hover:bg-accent/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                selectedId === t.id && 'border-primary bg-muted ring-1 ring-primary/30',
              )}
            >
              <span className="flex w-full items-center gap-2">
                <FileText className="size-4 shrink-0 text-primary-ink" aria-hidden />
                <span className="min-w-0 flex-1 truncate font-mono text-[13px] font-medium">{t.name}</span>
                <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground uppercase">{t.language}</span>
              </span>
              <span className="line-clamp-2 text-xs text-muted-foreground">{templatePreviewText(t.components, 160) || 'No body text'}</span>
              <span className="text-[10.5px] font-medium tracking-wide text-muted-foreground/80 uppercase">{t.category.toLowerCase()}</span>
            </button>
          </li>
        ))}
      </ul>
      {!filtered.length ? <p className="py-6 text-center text-sm text-muted-foreground">No templates match “{q}”.</p> : null}
    </div>
  )
}

export function SendTemplateDialog({ open, onOpenChange, conversationId, contact }: Props) {
  const ws = useWorkspaceId()
  const { whatsapp } = useWorkspace()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const invalidatePlan = useInvalidatePlan()
  const cache = useMessageCache(conversationId)
  const templates = useApprovedTemplates({ enabled: open })
  const [template, setTemplate] = useState<Template | null>(null)
  const [mapping, setMapping] = useState<VariableMapping>({})
  const [sending, setSending] = useState(false)
  const [showErrors, setShowErrors] = useState(false)

  const optedOut = contact.opt_in_status === 'opted_out'
  const errors = template ? mappingErrors(template, mapping) : []
  const attributeKeys = Object.keys(contact.attributes ?? {})

  const reset = () => {
    setTemplate(null)
    setMapping({})
    setShowErrors(false)
  }

  const pick = (t: Template) => {
    setTemplate(t)
    setMapping((prev) => mappingForTemplate(t, template?.id === t.id ? prev : null))
    setShowErrors(false)
  }

  const send = async () => {
    if (!template) return
    if (errors.length) {
      setShowErrors(true)
      return
    }
    setSending(true)
    try {
      const { message } = await api.messages.send({
        contactId: contact.id,
        type: 'template',
        templateId: template.id,
        variables: cleanMapping(mapping),
      })
      cache.upsert(message)
      invalidatePlan()
      patchConversationCaches(queryClient, ws, conversationId, {
        last_message_at: message.created_at,
        last_message_preview: (message.body ?? `[template]`).slice(0, 160),
        last_message_direction: 'outbound',
      })
      toast.success('Template sent', { description: template.name })
      onOpenChange(false)
      reset()
    } catch (err) {
      toastSendError(err, { navigate })
    } finally {
      setSending(false)
    }
  }

  const list = templates.data ?? []

  let body
  if (templates.isPending) {
    body = (
      <div className="grid gap-2 sm:grid-cols-2" aria-hidden>
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
    )
  } else if (templates.isError) {
    body = (
      <EmptyState
        size="sm"
        variant="plain"
        title="Couldn’t load templates"
        description={getErrorMessage(templates.error)}
        action={
          <Button size="sm" variant="outline" onClick={() => void templates.refetch()}>
            <RotateCcw /> Retry
          </Button>
        }
      />
    )
  } else if (!list.length) {
    body = (
      <EmptyState
        size="sm"
        variant="plain"
        icon={FileText}
        title="No approved templates yet"
        description="Create a template and wait for Meta to approve it (usually minutes), or sync existing templates from your WhatsApp Business account."
        action={
          <Button asChild size="sm" variant="outline">
            <Link to="/templates">Go to Templates</Link>
          </Button>
        }
      />
    )
  } else if (!template) {
    body = <TemplatePickerList templates={list} onPick={pick} />
  } else {
    body = (
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-4">
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setTemplate(null)} className="-ml-2">
              <ArrowLeft /> All templates
            </Button>
            <StatusBadge kind="template" status={template.status} size="sm" className="ml-auto" />
          </div>
          <div className="rounded-xl border bg-muted/30 p-3">
            <p className="font-mono text-sm font-medium">{template.name}</p>
            <p className="text-xs text-muted-foreground">
              {template.category.toLowerCase()} · {template.language}
            </p>
          </div>
          <VariableMappingEditor template={template} value={mapping} onChange={setMapping} attributeKeys={attributeKeys} />
          {showErrors && errors.length ? (
            <ul className="space-y-1 rounded-lg border border-destructive/30 bg-destructive/6 px-3 py-2 text-sm text-destructive" role="alert">
              {errors.map((e) => (
                <li key={e}>• {e}</li>
              ))}
            </ul>
          ) : null}
        </div>
        <div className="min-w-0">
          <p className="mb-2 text-xs font-medium text-muted-foreground">Preview for {contact.name || 'this contact'}</p>
          <MappedTemplatePreview
            template={template}
            mapping={mapping}
            contact={contact}
            businessName={whatsapp.account?.verified_name}
            frame={false}
            className="rounded-xl border"
          />
        </div>
      </div>
    )
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(o) => {
        if (sending) return
        onOpenChange(o)
        if (!o) reset()
      }}
      title="Send a template"
      description="Approved templates can be sent anytime — even outside the 24-hour customer service window."
      size="xl"
      footer={
        <>
          {optedOut ? (
            <p className="mr-auto flex items-center gap-1.5 text-sm text-destructive">
              <ShieldOff className="size-4" aria-hidden /> Contact opted out — templates are blocked.
            </p>
          ) : null}
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={sending}>
            Cancel
          </Button>
          <Button type="button" onClick={() => void send()} disabled={!template || sending || optedOut}>
            {sending ? <Spinner /> : <Send />} Send template
          </Button>
        </>
      }
    >
      {body}
    </ResponsiveDialog>
  )
}
