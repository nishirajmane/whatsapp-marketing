import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AlertTriangle, Bold, Code, FileText, Hand, Info, Italic, KeyRound, MessageSquareText, Save, Strikethrough } from 'lucide-react'
import { toast } from 'sonner'

import { Switch } from '@/components/animate-ui/components/radix/switch'
import { ChipInput } from '@/components/shared/ChipInput'
import { ResponsiveDialog } from '@/components/shared/ResponsiveDialog'
import {
  cleanMapping,
  MappedTemplatePreview,
  mappingErrors,
  mappingForTemplate,
  VariableMappingEditor,
} from '@/components/shared/VariableMappingEditor'
import { WhatsAppBubble, WhatsAppPreview } from '@/components/shared/WhatsAppPreview'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { useApprovedTemplates } from '@/hooks/useApprovedTemplates'
import { useWorkspace } from '@/hooks/useWorkspace'
import { getErrorMessage } from '@/lib/api'
import type { AutomationMatchType, TemplateComponent, VariableMapping } from '@/lib/types'
import { SAMPLE_CONTACT } from '@/lib/variables'
import { cn } from '@/lib/utils'
import { useAutomationMutations, type AutomationInput, type AutomationWithTemplate } from '../useAutomations'

const MAX_TEXT = 4096

const schema = z
  .object({
    name: z.string().trim().min(1, 'Give the automation a name').max(80, 'Keep it under 80 characters'),
    trigger_type: z.enum(['welcome', 'keyword']),
    keywords: z.array(z.string()).max(30, 'Up to 30 keywords'),
    match_type: z.enum(['exact', 'contains', 'starts_with']),
    response_type: z.enum(['text', 'template']),
    response_text: z.string().max(MAX_TEXT, `WhatsApp messages are limited to ${MAX_TEXT} characters`),
    template_id: z.string().nullable(),
    priority: z.number({ error: 'Enter a number' }).int('Whole numbers only').min(-100, 'Between -100 and 100').max(100, 'Between -100 and 100'),
    is_active: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.trigger_type === 'keyword' && !v.keywords.length) ctx.addIssue({ code: 'custom', path: ['keywords'], message: 'Add at least one keyword' })
    if (v.response_type === 'text' && !v.response_text.trim()) ctx.addIssue({ code: 'custom', path: ['response_text'], message: 'Write the reply message' })
    if (v.response_type === 'template' && !v.template_id) ctx.addIssue({ code: 'custom', path: ['template_id'], message: 'Choose an approved template' })
  })
type Values = z.infer<typeof schema>

export type AutomationDraft = Partial<AutomationInput> & { template_variables?: VariableMapping }

const MATCH_HELP: Record<AutomationMatchType, string> = {
  exact: 'The whole message must equal a keyword (e.g. “PRICE”). Safest — fewer accidental matches.',
  contains: 'Fires when a keyword appears anywhere in the message (e.g. “what is the price?”).',
  starts_with: 'Fires when the message begins with a keyword (e.g. “PRICE list please”).',
}

function toValues(a: AutomationWithTemplate | null, draft?: AutomationDraft | null): Values {
  const src = a ?? draft ?? {}
  return {
    name: src.name ?? '',
    trigger_type: src.trigger_type ?? 'keyword',
    keywords: src.keywords ?? [],
    match_type: src.match_type ?? 'exact',
    response_type: src.response_type ?? 'text',
    response_text: src.response_text ?? '',
    template_id: src.template_id ?? null,
    priority: src.priority ?? 0,
    is_active: src.is_active ?? true,
  }
}

const keywordTransform = (s: string) => s.trim().replace(/\s+/g, ' ').toUpperCase().slice(0, 60)

function FormatToolbar({ onWrap }: { onWrap: (marker: string) => void }) {
  const tools = [
    { marker: '*', icon: Bold, label: 'Bold' },
    { marker: '_', icon: Italic, label: 'Italic' },
    { marker: '~', icon: Strikethrough, label: 'Strikethrough' },
    { marker: '```', icon: Code, label: 'Monospace' },
  ]
  return (
    <div className="flex items-center gap-0.5" role="toolbar" aria-label="Text formatting">
      {tools.map((t) => (
        <Button key={t.label} type="button" variant="ghost" size="icon-sm" onClick={() => onWrap(t.marker)} aria-label={t.label} title={t.label}>
          <t.icon />
        </Button>
      ))}
    </div>
  )
}

type Props = {
  open: boolean
  onOpenChange: (o: boolean) => void
  automation: AutomationWithTemplate | null
  draft?: AutomationDraft | null
  /** Other rules, to warn about a second welcome message. */
  existing: AutomationWithTemplate[]
}

export function AutomationDialog({ open, onOpenChange, automation, draft, existing }: Props) {
  const { workspace, whatsapp } = useWorkspace()
  const { save } = useAutomationMutations()
  const templates = useApprovedTemplates({ enabled: open })
  const textRef = useRef<HTMLTextAreaElement | null>(null)
  const [mapping, setMapping] = useState<VariableMapping>({})
  const [mappingTouched, setMappingTouched] = useState(false)

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: toValues(automation, draft) })

  const [triggerType, keywords, matchType, responseType, responseText, templateId] = useWatch({
    control,
    name: ['trigger_type', 'keywords', 'match_type', 'response_type', 'response_text', 'template_id'],
  })

  useEffect(() => {
    if (!open) return
    reset(toValues(automation, draft))
    setMapping(automation?.template_variables ?? draft?.template_variables ?? {})
    setMappingTouched(false)
  }, [open, automation, draft, reset])

  const template = useMemo(() => {
    const list = templates.data ?? []
    return list.find((t) => t.id === templateId) ?? null
  }, [templates.data, templateId])

  // Resize the mapping to the chosen template (keeps existing bindings).
  useEffect(() => {
    if (template) setMapping((prev) => mappingForTemplate(template, prev))
  }, [template])

  const selectedMissing = responseType === 'template' && templateId && templates.data && !template
  const mErrors = responseType === 'template' && template ? mappingErrors(template, mapping) : []

  const optKeywords = useMemo(
    () => new Set([...(workspace?.opt_out_keywords ?? []), ...(workspace?.opt_in_keywords ?? [])].map((k) => k.toUpperCase())),
    [workspace],
  )
  const clashing = keywords.filter((k) => optKeywords.has(k.toUpperCase()))
  const otherWelcome = existing.find((a) => a.trigger_type === 'welcome' && a.id !== automation?.id && a.is_active)

  const wrapSelection = (marker: string) => {
    const el = textRef.current
    const value = getValues('response_text')
    const start = el?.selectionStart ?? value.length
    const end = el?.selectionEnd ?? value.length
    const selected = value.slice(start, end) || 'text'
    const next = `${value.slice(0, start)}${marker}${selected}${marker}${value.slice(end)}`
    setValue('response_text', next, { shouldDirty: true, shouldValidate: !!errors.response_text })
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(start + marker.length, start + marker.length + selected.length)
    })
  }

  const onSubmit = handleSubmit(async (v) => {
    if (v.response_type === 'template') {
      setMappingTouched(true)
      if (!template) {
        toast.error('The selected template isn’t approved anymore. Pick another one.')
        return
      }
      if (mErrors.length) {
        toast.error('Finish the template variables', { description: mErrors[0] })
        return
      }
    }
    const input: AutomationInput = {
      name: v.name,
      trigger_type: v.trigger_type,
      keywords: v.trigger_type === 'keyword' ? v.keywords : [],
      match_type: v.match_type,
      response_type: v.response_type,
      response_text: v.response_type === 'text' ? v.response_text.trim() : null,
      template_id: v.response_type === 'template' ? v.template_id : null,
      template_variables: v.response_type === 'template' ? cleanMapping(mapping) : {},
      is_active: v.is_active,
      priority: v.priority,
    }
    try {
      await save.mutateAsync({ id: automation?.id, input })
      toast.success(automation ? 'Automation saved' : 'Automation created', {
        description: v.is_active ? 'It’s live and will reply to new messages.' : 'It’s paused — turn it on when ready.',
      })
      onOpenChange(false)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save the automation'))
    }
  })

  const sampleIncoming = triggerType === 'welcome' ? 'Hi! 👋' : (keywords[0] ?? 'PRICE')
  const textComponents: TemplateComponent[] = [{ type: 'BODY', text: responseText || '' }]

  const preview = (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground">Live preview</p>
      {responseType === 'template' ? (
        template ? (
          <MappedTemplatePreview template={template} mapping={mapping} contact={SAMPLE_CONTACT} businessName={whatsapp.account?.verified_name} />
        ) : (
          <div className="flex aspect-[9/16] max-h-[420px] items-center justify-center rounded-[2rem] border border-dashed p-6 text-center text-sm text-muted-foreground">
            Choose a template to preview it.
          </div>
        )
      ) : (
        <WhatsAppPreview components={textComponents} businessName={whatsapp.account?.verified_name} highlightPlaceholders={false} useExamples={false}>
          <WhatsAppBubble direction="inbound" time={new Date()}>
            {sampleIncoming}
          </WhatsAppBubble>
        </WhatsAppPreview>
      )}
    </div>
  )

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(o) => !isSubmitting && onOpenChange(o)}
      title={automation ? 'Edit automation' : 'New automation'}
      description="Reply automatically when customers message your WhatsApp number."
      size="xl"
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form="automation-form" disabled={isSubmitting}>
            {isSubmitting ? <Spinner /> : <Save />}
            {automation ? 'Save changes' : 'Create automation'}
          </Button>
        </>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <form id="automation-form" onSubmit={onSubmit} noValidate className="min-w-0">
          <FieldGroup className="gap-5">
            <Field data-invalid={!!errors.name}>
              <FieldLabel htmlFor="a-name">Name</FieldLabel>
              <Input id="a-name" placeholder="e.g. Price list reply" aria-invalid={!!errors.name} {...register('name')} />
              <FieldError errors={[errors.name]} />
            </Field>

            <Field>
              <FieldLabel>Trigger</FieldLabel>
              <Controller
                control={control}
                name="trigger_type"
                render={({ field }) => (
                  <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Trigger">
                    {(
                      [
                        { value: 'keyword', icon: KeyRound, title: 'Keyword', desc: 'When a message matches a keyword' },
                        { value: 'welcome', icon: Hand, title: 'Welcome message', desc: 'The first time a contact messages you' },
                      ] as const
                    ).map((o) => (
                      <button
                        key={o.value}
                        type="button"
                        role="radio"
                        aria-checked={field.value === o.value}
                        onClick={() => field.onChange(o.value)}
                        className={cn(
                          'flex items-start gap-3 rounded-xl border p-3 text-left transition-colors hover:bg-accent/40 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                          field.value === o.value && 'border-primary/50 bg-muted ring-1 ring-primary/20',
                        )}
                      >
                        <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-lg', field.value === o.value ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>
                          <o.icon className="size-4" aria-hidden />
                        </span>
                        <span>
                          <span className="block text-sm font-medium">{o.title}</span>
                          <span className="block text-xs text-muted-foreground">{o.desc}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              />
              {triggerType === 'welcome' && otherWelcome ? (
                <p className="flex gap-2 text-xs text-warning">
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                  “{otherWelcome.name}” is also an active welcome message. Only the one with the highest priority is sent.
                </p>
              ) : null}
            </Field>

            {triggerType === 'keyword' ? (
              <div className="grid gap-4 rounded-xl border bg-muted/20 p-4">
                <Field data-invalid={!!errors.keywords}>
                  <FieldLabel htmlFor="a-keywords">Keywords</FieldLabel>
                  <Controller
                    control={control}
                    name="keywords"
                    render={({ field }) => (
                      <ChipInput
                        id="a-keywords"
                        value={field.value}
                        onChange={field.onChange}
                        transform={keywordTransform}
                        placeholder="PRICE, MENU, HOURS…"
                        aria-invalid={!!errors.keywords}
                        max={30}
                      />
                    )}
                  />
                  {errors.keywords ? (
                    <FieldError errors={[errors.keywords]} />
                  ) : (
                    <FieldDescription>Press Enter or comma to add. Matching ignores upper/lower case.</FieldDescription>
                  )}
                  {clashing.length ? (
                    <p className="flex gap-2 text-xs text-warning">
                      <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                      {clashing.join(', ')} {clashing.length === 1 ? 'is an' : 'are'} opt-in/opt-out keyword{clashing.length === 1 ? '' : 's'} — those messages are handled by your subscription rules and never reach automations.
                    </p>
                  ) : null}
                </Field>
                <Field>
                  <FieldLabel htmlFor="a-match">Match when the message…</FieldLabel>
                  <Controller
                    control={control}
                    name="match_type"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger id="a-match" className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="exact">Is exactly a keyword</SelectItem>
                          <SelectItem value="contains">Contains a keyword</SelectItem>
                          <SelectItem value="starts_with">Starts with a keyword</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <FieldDescription>{MATCH_HELP[matchType]}</FieldDescription>
                </Field>
              </div>
            ) : null}

            <Field>
              <FieldLabel>Reply with</FieldLabel>
              <Controller
                control={control}
                name="response_type"
                render={({ field }) => (
                  <div className="inline-flex w-full rounded-lg bg-muted p-1 sm:w-auto" role="radiogroup" aria-label="Reply type">
                    {(
                      [
                        { value: 'text', icon: MessageSquareText, label: 'Text message' },
                        { value: 'template', icon: FileText, label: 'Template' },
                      ] as const
                    ).map((o) => (
                      <button
                        key={o.value}
                        type="button"
                        role="radio"
                        aria-checked={field.value === o.value}
                        onClick={() => field.onChange(o.value)}
                        className={cn(
                          'flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:flex-none',
                          field.value === o.value && 'bg-background text-foreground shadow-sm',
                        )}
                      >
                        <o.icon className="size-4" aria-hidden /> {o.label}
                      </button>
                    ))}
                  </div>
                )}
              />
            </Field>

            {responseType === 'text' ? (
              <Field data-invalid={!!errors.response_text}>
                <div className="flex items-end justify-between gap-2">
                  <FieldLabel htmlFor="a-text">Message</FieldLabel>
                  <FormatToolbar onWrap={wrapSelection} />
                </div>
                <Controller
                  control={control}
                  name="response_text"
                  render={({ field }) => (
                    <Textarea
                      id="a-text"
                      ref={(el) => {
                        field.ref(el)
                        textRef.current = el
                      }}
                      value={field.value}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      rows={6}
                      placeholder={'Hi! 👋 Thanks for reaching out.\n\nHere’s our *price list*: …'}
                      aria-invalid={!!errors.response_text}
                      className="min-h-36 resize-y"
                    />
                  )}
                />
                <div className="flex items-start justify-between gap-3">
                  {errors.response_text ? (
                    <FieldError errors={[errors.response_text]} />
                  ) : (
                    <FieldDescription className="flex gap-1.5">
                      <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                      Free-form text is allowed here: the customer just messaged you, so the 24-hour window is open.
                    </FieldDescription>
                  )}
                  <span className={cn('shrink-0 font-numeric text-xs text-muted-foreground', responseText.length > MAX_TEXT && 'font-medium text-destructive')}>
                    {responseText.length.toLocaleString()}/{MAX_TEXT.toLocaleString()}
                  </span>
                </div>
              </Field>
            ) : (
              <div className="space-y-4">
                <Field data-invalid={!!errors.template_id || !!selectedMissing}>
                  <FieldLabel htmlFor="a-template">Approved template</FieldLabel>
                  {templates.isPending ? (
                    <Skeleton className="h-11 w-full rounded-lg md:h-9" />
                  ) : templates.data?.length ? (
                    <Controller
                      control={control}
                      name="template_id"
                      render={({ field }) => (
                        <Select value={field.value ?? undefined} onValueChange={field.onChange}>
                          <SelectTrigger id="a-template" className="w-full" aria-invalid={!!errors.template_id}>
                            <SelectValue placeholder="Choose a template" />
                          </SelectTrigger>
                          <SelectContent className="max-h-72">
                            {templates.data.map((t) => (
                              <SelectItem key={t.id} value={t.id}>
                                <span className="font-mono text-[13px]">{t.name}</span>
                                <span className="text-xs text-muted-foreground uppercase">{t.language}</span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  ) : (
                    <p className="rounded-lg border border-dashed px-3 py-3 text-sm text-muted-foreground">
                      No approved templates yet.{' '}
                      <Link to="/templates" className="font-medium text-primary-ink hover:underline">
                        Create or sync templates
                      </Link>{' '}
                      — or reply with a text message instead.
                    </p>
                  )}
                  {selectedMissing ? (
                    <p className="text-sm text-destructive">The saved template ({automation?.template?.name ?? 'unknown'}) is no longer approved. Choose another.</p>
                  ) : (
                    <FieldError errors={[errors.template_id]} />
                  )}
                </Field>
                {template ? (
                  <div className="space-y-2">
                    <p className="text-sm font-medium">Variables</p>
                    <VariableMappingEditor template={template} value={mapping} onChange={setMapping} />
                    {mappingTouched && mErrors.length ? (
                      <ul className="space-y-0.5 text-sm text-destructive" role="alert">
                        {mErrors.map((e) => (
                          <li key={e}>• {e}</li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                ) : null}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <Field data-invalid={!!errors.priority}>
                <FieldLabel htmlFor="a-priority">Priority</FieldLabel>
                <Input id="a-priority" type="number" inputMode="numeric" step={1} min={-100} max={100} aria-invalid={!!errors.priority} className="font-numeric" {...register('priority', { valueAsNumber: true })} />
                {errors.priority ? <FieldError errors={[errors.priority]} /> : <FieldDescription>Higher runs first when several rules match.</FieldDescription>}
              </Field>
              <Field>
                <FieldLabel htmlFor="a-active">Status</FieldLabel>
                <Controller
                  control={control}
                  name="is_active"
                  render={({ field }) => (
                    <label htmlFor="a-active" className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 md:min-h-9">
                      <Switch id="a-active" checked={field.value} onCheckedChange={field.onChange} />
                      <span className="text-sm">{field.value ? 'Active — replies automatically' : 'Paused'}</span>
                    </label>
                  )}
                />
              </Field>
            </div>
          </FieldGroup>
        </form>

        <aside className="min-w-0 lg:sticky lg:top-0 lg:self-start">{preview}</aside>
      </div>
    </ResponsiveDialog>
  )
}
