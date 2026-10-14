import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { Controller, FormProvider, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AlertTriangle, ArrowLeft, Clock, FileText, Image, Info, KeyRound, Lightbulb, Megaphone, Type, Video, Wrench, X } from 'lucide-react'
import { toast } from 'sonner'

import { RadioGroup, RadioGroupItem } from '@/components/animate-ui/components/radix/radio-group'
import { Switch } from '@/components/animate-ui/components/radix/switch'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/animate-ui/components/radix/tooltip'
import { ConnectionGate } from '@/components/shared/ConnectionGate'
import { MediaPicker } from '@/components/shared/MediaPicker'
import { PageHeader } from '@/components/shared/PageHeader'
import { WhatsAppPreview } from '@/components/shared/WhatsAppPreview'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { useWorkspace } from '@/hooks/useWorkspace'
import { ApiError, getErrorMessage } from '@/lib/api'
import { extractPlaceholders } from '@/lib/templates'
import type { TemplateCategory } from '@/lib/types'
import { cn } from '@/lib/utils'
import {
  buildComponents,
  CATEGORY_ORDER,
  DEFAULT_FORM,
  LIMITS,
  previewComponents,
  slugifyName,
  templateFormSchema,
  type HeaderType,
  type TemplateForm,
} from './builder/model'
import { BodyEditor } from './components/BodyEditor'
import { ButtonsEditor } from './components/ButtonsEditor'
import { LanguageCombobox } from './components/LanguageCombobox'
import { CATEGORY_INFO, useCreateTemplate, useTemplates } from './useTemplates'

const CATEGORY_ICON: Record<TemplateCategory, typeof Megaphone> = { MARKETING: Megaphone, UTILITY: Wrench, AUTHENTICATION: KeyRound }

const HEADER_OPTIONS: { value: HeaderType; label: string; icon: typeof Type; soon?: boolean }[] = [
  { value: 'NONE', label: 'None', icon: X },
  { value: 'TEXT', label: 'Text', icon: Type },
  { value: 'IMAGE', label: 'Image', icon: Image },
  { value: 'VIDEO', label: 'Video', icon: Video, soon: true },
  { value: 'DOCUMENT', label: 'Document', icon: FileText, soon: true },
]

function Section({ title, description, children, optional }: { title: string; description?: ReactNode; children: ReactNode; optional?: boolean }) {
  return (
    <section className="rounded-xl border bg-card shadow-xs">
      <div className="border-b px-5 py-4 sm:px-6">
        <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight">
          {title}
          {optional ? <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">Optional</span> : null}
        </h2>
        {description ? <p className="mt-0.5 text-sm text-muted-foreground">{description}</p> : null}
      </div>
      <div className="px-5 py-5 sm:px-6">{children}</div>
    </section>
  )
}

function Counter({ value, max }: { value: number; max: number }) {
  return <span className={cn('font-numeric text-xs text-muted-foreground', value > max && 'text-destructive')}>{value}/{max}</span>
}

function Builder() {
  const navigate = useNavigate()
  const { whatsapp } = useWorkspace()
  const create = useCreateTemplate()
  const existing = useTemplates()
  const [serverError, setServerError] = useState<string | null>(null)

  const form = useForm<TemplateForm>({
    resolver: zodResolver(templateFormSchema),
    defaultValues: DEFAULT_FORM,
    mode: 'onTouched',
  })
  const {
    control,
    register,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors, isSubmitting, isDirty },
  } = form
  const values = useWatch({ control }) as TemplateForm
  const category = values.category ?? 'MARKETING'
  const headerType = values.headerType ?? 'NONE'
  const isAuth = category === 'AUTHENTICATION'

  // Cheap — recompute every render (useWatch may reuse the same object for nested updates).
  const preview = previewComponents({ ...DEFAULT_FORM, ...values })
  const nameTaken = useMemo(
    () => !!values.name && (existing.data ?? []).some((t) => t.name === values.name && t.language === values.language),
    [existing.data, values.name, values.language],
  )

  // Drop sample values for variables that no longer exist in the body.
  useEffect(() => {
    const vars = new Set(extractPlaceholders(values.body))
    const ex = getValues('bodyExamples') ?? {}
    const stale = Object.keys(ex).filter((k) => !vars.has(k))
    if (stale.length) {
      const next = { ...ex }
      for (const k of stale) delete next[k]
      setValue('bodyExamples', next)
    }
  }, [values.body, getValues, setValue])

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!isDirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [isDirty])

  const onSubmit = handleSubmit(
    async (v) => {
      setServerError(null)
      try {
        await create.mutateAsync({
          name: v.name,
          language: v.language,
          category: v.category,
          components: buildComponents(v),
          // The API uploads the image to Meta (if needed) and builds the header itself.
          ...(v.headerType === 'IMAGE' && v.headerAsset ? { headerMedia: { assetId: v.headerAsset.id } } : {}),
        })
        toast.success('Submitted for review', { description: 'Meta usually reviews templates within minutes, sometimes up to 24 hours.' })
        form.reset(v)
        navigate('/templates')
      } catch (err) {
        const msg = getErrorMessage(err)
        if (err instanceof ApiError && err.code === 'WHATSAPP_NOT_CONNECTED') {
          toast.error('Connect your WhatsApp number first', {
            action: { label: 'Open Settings', onClick: () => navigate('/settings?tab=whatsapp') },
          })
        } else toast.error('Template not submitted', { description: msg })
        setServerError(msg)
        window.scrollTo({ top: 0, behavior: 'smooth' })
      }
    },
    () => toast.error('Please fix the highlighted fields'),
  )

  return (
    <FormProvider {...form}>
      <form onSubmit={onSubmit} noValidate className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)]">
        <div className="flex min-w-0 flex-col gap-5">
          {serverError ? (
            <Alert variant="destructive" className="border-destructive/30 bg-destructive/5">
              <AlertTriangle />
              <AlertTitle>Template not submitted</AlertTitle>
              <AlertDescription>{serverError}</AlertDescription>
            </Alert>
          ) : null}

          <Section title="Basics" description="Name, category and language can’t be changed after submission.">
            <FieldGroup>
              <Field data-invalid={!!errors.name}>
                <div className="flex items-end justify-between gap-2">
                  <FieldLabel htmlFor="tpl-name">Template name</FieldLabel>
                  <Counter value={values.name?.length ?? 0} max={512} />
                </div>
                <Controller
                  control={control}
                  name="name"
                  render={({ field }) => (
                    <Input
                      id="tpl-name"
                      value={field.value}
                      onChange={(e) => field.onChange(slugifyName(e.target.value))}
                      onBlur={() => {
                        field.onChange(field.value.replace(/^_+|_+$/g, ''))
                        field.onBlur()
                      }}
                      autoComplete="off"
                      spellCheck={false}
                      className="font-mono"
                      aria-invalid={!!errors.name}
                      placeholder="summer_sale_2026"
                    />
                  )}
                />
                <FieldDescription>Lowercase letters, numbers and underscores — spaces turn into underscores as you type.</FieldDescription>
                {nameTaken ? (
                  <p className="flex items-center gap-1.5 text-xs text-warning">
                    <AlertTriangle className="size-3.5" aria-hidden /> A template with this name and language already exists.
                  </p>
                ) : null}
                <FieldError errors={[errors.name]} />
              </Field>

              <Field data-invalid={!!errors.category}>
                <FieldLabel>Category</FieldLabel>
                <Controller
                  control={control}
                  name="category"
                  render={({ field }) => (
                    <RadioGroup value={field.value} onValueChange={field.onChange} className="grid gap-2 md:grid-cols-3" aria-label="Category">
                      {CATEGORY_ORDER.map((c) => {
                        const Icon = CATEGORY_ICON[c]
                        const active = field.value === c
                        return (
                          <label
                            key={c}
                            htmlFor={`cat-${c}`}
                            className={cn(
                              'relative flex cursor-pointer flex-col gap-1.5 rounded-lg border p-3 transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50',
                              active ? 'border-primary/50 bg-muted' : 'hover:bg-accent/50',
                            )}
                          >
                            <span className="flex items-center justify-between gap-2">
                              <span className="flex items-center gap-2 text-sm font-medium">
                                <Icon className={cn('size-4', active ? 'text-primary-ink' : 'text-muted-foreground')} aria-hidden />
                                {CATEGORY_INFO[c].label}
                              </span>
                              <RadioGroupItem id={`cat-${c}`} value={c} />
                            </span>
                            <span className="text-xs text-muted-foreground">{CATEGORY_INFO[c].description}</span>
                            <span className="text-[11px] font-medium text-highlight-foreground dark:text-highlight">{CATEGORY_INFO[c].pricing}</span>
                          </label>
                        )
                      })}
                    </RadioGroup>
                  )}
                />
                <FieldDescription>Meta may re-categorise a template if the content doesn’t match the category.</FieldDescription>
              </Field>

              <Field data-invalid={!!errors.language} className="max-w-sm">
                <FieldLabel htmlFor="tpl-language">Language</FieldLabel>
                <Controller
                  control={control}
                  name="language"
                  render={({ field }) => <LanguageCombobox id="tpl-language" value={field.value} onChange={field.onChange} invalid={!!errors.language} />}
                />
                <FieldError errors={[errors.language]} />
              </Field>
            </FieldGroup>
          </Section>

          {isAuth ? (
            <Section title="Authentication message" description="Meta fixes the wording of one-time-passcode templates; you choose the options.">
              <FieldGroup>
                <Controller
                  control={control}
                  name="authSecurity"
                  render={({ field }) => (
                    <label className="flex cursor-pointer items-start gap-3">
                      <Switch checked={field.value} onCheckedChange={field.onChange} className="mt-0.5" aria-label="Add security recommendation" />
                      <span className="text-sm">
                        <span className="font-medium">Add security recommendation</span>
                        <span className="block text-xs text-muted-foreground">Appends “For your security, do not share this code.”</span>
                      </span>
                    </label>
                  )}
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field data-invalid={!!errors.authExpiry}>
                    <FieldLabel htmlFor="tpl-expiry">Code expires after (minutes)</FieldLabel>
                    <Input id="tpl-expiry" inputMode="numeric" className="font-numeric" aria-invalid={!!errors.authExpiry} {...register('authExpiry')} />
                    <FieldDescription>Leave empty to hide the expiry footer.</FieldDescription>
                    <FieldError errors={[errors.authExpiry]} />
                  </Field>
                  <Field data-invalid={!!errors.authButtonText}>
                    <FieldLabel htmlFor="tpl-authbtn">Copy-code button text</FieldLabel>
                    <Input id="tpl-authbtn" maxLength={LIMITS.buttonText} aria-invalid={!!errors.authButtonText} {...register('authButtonText')} />
                    <FieldError errors={[errors.authButtonText]} />
                  </Field>
                </div>
              </FieldGroup>
            </Section>
          ) : (
            <>
              <Section title="Header" optional description="A bold title line above your message.">
                <FieldGroup>
                  <Controller
                    control={control}
                    name="headerType"
                    render={({ field }) => (
                      <div role="radiogroup" aria-label="Header type" className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                        {HEADER_OPTIONS.map((o) => {
                          const active = field.value === o.value
                          const btn = (
                            <button
                              type="button"
                              role="radio"
                              aria-checked={active}
                              aria-disabled={o.soon || undefined}
                              onClick={() => !o.soon && field.onChange(o.value)}
                              className={cn(
                                'flex min-h-11 w-full flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2 text-xs font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                                active ? 'border-primary/50 bg-muted text-primary-ink' : 'hover:bg-accent/50',
                                o.soon && 'cursor-not-allowed opacity-55 hover:bg-transparent',
                              )}
                            >
                              <o.icon className="size-4" aria-hidden />
                              {o.label}
                            </button>
                          )
                          return o.soon ? (
                            <Tooltip key={o.value}>
                              <TooltipTrigger asChild>{btn}</TooltipTrigger>
                              <TooltipContent>Coming soon — media samples need an upload</TooltipContent>
                            </Tooltip>
                          ) : (
                            <div key={o.value}>{btn}</div>
                          )
                        })}
                      </div>
                    )}
                  />
                  <FieldError errors={[errors.headerType]} />
                  {headerType === 'TEXT' ? (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field data-invalid={!!errors.headerText}>
                        <div className="flex items-end justify-between gap-2">
                          <FieldLabel htmlFor="tpl-header">Header text</FieldLabel>
                          <Counter value={values.headerText?.length ?? 0} max={LIMITS.headerText} />
                        </div>
                        <div className="flex gap-2">
                          <Input
                            id="tpl-header"
                            maxLength={LIMITS.headerText}
                            aria-invalid={!!errors.headerText}
                            placeholder="Your order is confirmed"
                            {...register('headerText')}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            disabled={extractPlaceholders(values.headerText).length > 0}
                            onClick={() => setValue('headerText', `${getValues('headerText').trimEnd()} {{1}}`.trimStart(), { shouldDirty: true })}
                            aria-label="Add header variable"
                            className="shrink-0 font-mono text-xs"
                          >
                            {'+{{1}}'}
                          </Button>
                        </div>
                        <FieldError errors={[errors.headerText]} />
                      </Field>
                      {extractPlaceholders(values.headerText).length > 0 ? (
                        <Field data-invalid={!!errors.headerExample}>
                          <FieldLabel htmlFor="tpl-header-ex">
                            Sample for <span className="font-mono">{'{{1}}'}</span>
                          </FieldLabel>
                          <Input id="tpl-header-ex" aria-invalid={!!errors.headerExample} placeholder="Priya" {...register('headerExample')} />
                          <FieldError errors={[errors.headerExample]} />
                        </Field>
                      ) : null}
                    </div>
                  ) : null}
                  {headerType === 'IMAGE' ? (
                    <Field data-invalid={!!errors.headerAsset}>
                      <FieldLabel htmlFor="tpl-header-image">Header image</FieldLabel>
                      <MediaPicker
                        id="tpl-header-image"
                        value={values.headerAsset ?? null}
                        onChange={(asset) => setValue('headerAsset', asset, { shouldDirty: true, shouldValidate: true })}
                        invalid={!!errors.headerAsset}
                      />
                      <FieldDescription>Shown above the message for every recipient. JPEG, PNG or WebP.</FieldDescription>
                      <FieldError errors={[errors.headerAsset]} />
                    </Field>
                  ) : null}
                  <Alert className="border-info/25 bg-info/5">
                    <Info className="text-info" />
                    <AlertDescription>
                      Video and document headers need a sample uploaded to Meta, which isn’t supported here yet. Create those in Meta’s WhatsApp
                      Manager, then use <strong>Sync from Meta</strong>.
                    </AlertDescription>
                  </Alert>
                </FieldGroup>
              </Section>

              <Section title="Body" description="The main message. Keep it clear, personal and relevant.">
                <BodyEditor />
              </Section>

              <Section title="Footer" optional description="Small grey text under the message — great for opt-out hints.">
                <Field data-invalid={!!errors.footer}>
                  <div className="flex items-end justify-between gap-2">
                    <FieldLabel htmlFor="tpl-footer">Footer text</FieldLabel>
                    <Counter value={values.footer?.length ?? 0} max={LIMITS.footer} />
                  </div>
                  <Input id="tpl-footer" maxLength={LIMITS.footer} aria-invalid={!!errors.footer} placeholder="Reply STOP to unsubscribe" {...register('footer')} />
                  <FieldError errors={[errors.footer]} />
                </Field>
              </Section>

              <Section title="Buttons" optional description="Up to 10 buttons. WhatsApp shows 3 and folds the rest into “See all options”.">
                <ButtonsEditor />
              </Section>
            </>
          )}

          <div className="sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] z-10 flex flex-col-reverse gap-2 rounded-xl border bg-card/95 p-3 shadow-lg backdrop-blur sm:flex-row sm:items-center sm:justify-between md:bottom-4">
            <p className="hidden items-center gap-1.5 text-xs text-muted-foreground sm:flex">
              <Clock className="size-3.5 shrink-0" aria-hidden /> Reviews usually take minutes, up to 24 hours.
            </p>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" className="flex-1 sm:flex-none" onClick={() => navigate('/templates')}>
                Cancel
              </Button>
              <Button type="submit" className="flex-1 sm:flex-none" disabled={isSubmitting}>
                {isSubmitting ? <Spinner /> : null}
                {isSubmitting ? 'Submitting…' : 'Submit for review'}
              </Button>
            </div>
          </div>
        </div>

        <aside className="min-w-0 lg:sticky lg:top-20 lg:self-start" aria-label="Live preview">
          <div className="rounded-xl border bg-card p-4 shadow-xs">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Live preview</h2>
              <span className="text-xs text-muted-foreground">Sample values</span>
            </div>
            <div className="rounded-2xl bg-muted/40 p-3 sm:p-4">
              <WhatsAppPreview
                components={preview.components}
                bodyValues={preview.bodyValues}
                headerValues={preview.headerValues}
                headerMediaUrl={values.headerType === 'IMAGE' ? (values.headerAsset?.public_url ?? null) : null}
                businessName={whatsapp.account?.verified_name}
                useExamples={false}
              />
            </div>
            <div className="mt-4 space-y-2 rounded-lg bg-highlight/10 p-3 text-xs text-muted-foreground">
              <p className="flex items-center gap-1.5 font-medium text-foreground">
                <Lightbulb className="size-3.5 text-highlight-foreground dark:text-highlight" aria-hidden /> Approval tips
              </p>
              <ul className="list-disc space-y-1 pl-4">
                <li>Explain who you are and why the customer is receiving this.</li>
                <li>Don’t start or end the body with a variable.</li>
                <li>Avoid ALL CAPS, excessive emoji and misleading urgency.</li>
              </ul>
            </div>
          </div>
        </aside>
      </form>
    </FormProvider>
  )
}

export default function TemplateNewPage() {
  return (
    <>
      <PageHeader
        eyebrow={
          <Link to="/templates" className="inline-flex items-center gap-1 rounded-sm hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
            <ArrowLeft className="size-3.5" aria-hidden /> Templates
          </Link>
        }
        title="New template"
        description="Build a message, preview it live and submit it to Meta for approval."
      />
      <ConnectionGate feature="create message templates">
        <Builder />
      </ConnectionGate>
    </>
  )
}
