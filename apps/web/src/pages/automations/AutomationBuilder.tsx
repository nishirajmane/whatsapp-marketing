import { useCallback, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, type FieldErrors } from 'react-hook-form'
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Save, Trash2 } from 'lucide-react'
import { toast } from 'sonner'

import { mappingErrors } from '@/components/shared/VariableMappingEditor'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { useApprovedTemplates } from '@/hooks/useApprovedTemplates'
import { useTags } from '@/hooks/useTags'
import { ApiError, getErrorMessage, isColdStartError } from '@/lib/api'
import { HINDI_FONT_STYLE, useAutoLang, type AutoKey, type AutoLang, type T } from '@/lib/i18n/automations'
import type { Automation } from '@/lib/types'
import { cn } from '@/lib/utils'
import { formSchema, blankFormValues, errorText, STARTERS, toFormValues, toPayload, type FormValues } from './automationForm'
import { LangSwitch } from './components/Bits'
import type { BuilderCtx } from './components/ctx'
import { ReviewStep } from './components/ReviewStep'
import { RunsPanel } from './components/RunsPanel'
import { StepsStep } from './components/StepsStep'
import { TimingStep } from './components/TimingStep'
import { TriggerStep } from './components/TriggerStep'
import { useAutomation, useAutomationMutations } from './useAutomations'

const WIZARD_FIELDS: (keyof FormValues)[][] = [
  ['name', 'trigger_type', 'keywords', 'match_type', 'trigger_tag_id'],
  ['steps'],
  ['cooldown_hours', 'bh_enabled', 'bh_days', 'bh_start', 'bh_end'],
  [],
]
const WIZARD_LABEL: AutoKey[] = ['wizardStep1', 'wizardStep2', 'wizardStep3', 'wizardStep4']

/** Which wizard step holds the first error (so Save can send the user back to it). */
function firstStepWithError(errors: FieldErrors<FormValues>): number {
  if (errors.name || errors.trigger_type || errors.keywords || errors.match_type || errors.trigger_tag_id) return 0
  if (errors.steps) return 1
  return 2
}

export default function AutomationBuilder() {
  const { id } = useParams()
  const [search] = useSearchParams()
  const navigate = useNavigate()
  const { lang, setLang, t } = useAutoLang()
  const tagsQuery = useTags()
  const approved = useApprovedTemplates()
  const automation = useAutomation(id)
  const tags = tagsQuery.tags
  const tagName = useCallback((tid: string) => tags.find((x) => x.id === tid)?.name, [tags])

  const starter = STARTERS.find((s) => s.id === search.get('starter'))
  const starterValues = starter ? { ...starter.values, name: starter.name } : undefined

  let body
  if (id && automation.isPending) body = <BuilderSkeleton />
  else if (id && (automation.isError || (automation.isSuccess && !automation.data))) {
    body = (
      <div className="space-y-4 rounded-xl border p-5 text-lg">
        <p className="flex items-center gap-2">
          <AlertTriangle className="size-5 text-destructive" aria-hidden />
          {automation.isSuccess ? t('missing') : t('loadFail')}
        </p>
        <Button variant="outline" className="min-h-12 text-base" onClick={() => void automation.refetch()}>
          {t('retry')}
        </Button>
      </div>
    )
  } else {
    const existing: Automation | null = id ? (automation.data ?? null) : null
    const initial = existing ? toFormValues(existing) : blankFormValues(starterValues)
    body = (
      <Editor
        key={existing?.id ?? starter?.id ?? 'new'}
        t={t}
        lang={lang}

        existing={existing}
        initial={initial}
        approved={approved.data}
        approvedLoading={approved.isPending}
        tags={tags}
        tagName={tagName}
        onDone={() => navigate('/automations')}
      />
    )
  }

  return (
    <div className="space-y-5 pb-4" style={lang === 'hi' ? HINDI_FONT_STYLE : undefined}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" className="min-h-12 px-3 text-base" onClick={() => navigate('/automations')}>
          <ArrowLeft aria-hidden /> {t('back')}
        </Button>
        <LangSwitch lang={lang} setLang={setLang} t={t} />
      </div>
      <h1 className="text-2xl font-semibold tracking-tight">{t('pageTitle')}</h1>
      {body}
    </div>
  )
}

function BuilderSkeleton() {
  return (
    <div className="space-y-4" aria-hidden>
      <Skeleton className="h-12 w-full rounded-xl" />
      <Skeleton className="h-40 w-full rounded-xl" />
      <Skeleton className="h-24 w-full rounded-xl" />
    </div>
  )
}

type EditorProps = {
  t: T
  lang: AutoLang

  existing: Automation | null
  initial: FormValues
  approved: BuilderCtx['approved']
  approvedLoading: boolean
  tags: BuilderCtx['tags']
  tagName: BuilderCtx['tagName']
  onDone: () => void
}

function Editor({ t, lang, existing, initial, approved, approvedLoading, tags, tagName, onDone }: EditorProps) {
  const form = useForm<FormValues>({ resolver: zodResolver(formSchema), defaultValues: initial, mode: 'onTouched' })
  const { save, remove } = useAutomationMutations()
  const [step, setStep] = useState(0)
  const [view, setView] = useState<'build' | 'runs'>('build')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const { isDirty, isSubmitting } = form.formState

  const ctx: BuilderCtx = { t, lang, form, tags, approved, approvedLoading, tagName }

  const goTo = (n: number) => {
    setStep(n)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const next = async () => {
    const ok = await form.trigger(WIZARD_FIELDS[step])
    if (ok) goTo(Math.min(3, step + 1))
    else goTo(step) // stay; errors are shown inline
  }

  const submit = form.handleSubmit(
    async (v) => {
      for (const s of v.steps) {
        if (s.type !== 'template') continue
        const tpl = approved?.find((x) => x.id === s.template_id)
        if (!tpl) {
          toast.error(t('errNotApproved'))
          goTo(1)
          return
        }
        if (mappingErrors(tpl, s.variables).length) {
          toast.error(t('errVars'))
          goTo(1)
          return
        }
      }
      try {
        await save.mutateAsync({ id: existing?.id, input: toPayload(v, existing?.priority ?? 0) })
        toast.success(existing ? t('savedToast') : t('createdToast'))
        onDone()
      } catch (err) {
        toast.error(saveErrorText(t, err))
      }
    },
    (errors) => {
      const at = firstStepWithError(errors)
      goTo(at)
      const nodes = [errors.name, errors.trigger_type, errors.keywords, errors.trigger_tag_id, errors.steps, errors.cooldown_hours, errors.bh_days, errors.bh_end]
      const first = nodes.map((n) => (n as { message?: string } | undefined)?.message).find(Boolean)
      toast.error(first ? errorText(t, first) : t('errGeneric'))
    },
  )

  const doDelete = async () => {
    if (!existing) return
    try {
      await remove.mutateAsync(existing.id)
      toast.success(t('deletedToast'))
      onDone()
    } catch (err) {
      toast.error(saveErrorText(t, err))
    }
  }

  const canSave = !existing || isDirty

  return (
    <div className="space-y-5">
      {existing ? (
        <div role="tablist" aria-label={t('runs')} className="grid grid-cols-2 gap-2 rounded-xl bg-muted p-1">
          {(['build', 'runs'] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              onClick={() => setView(v)}
              className={cn(
                'min-h-12 rounded-lg text-base font-semibold text-muted-foreground transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                view === v && 'bg-background text-foreground shadow-sm',
              )}
            >
              {v === 'build' ? t('build') : t('runs')}
            </button>
          ))}
        </div>
      ) : null}

      {view === 'runs' && existing ? (
        <RunsPanel automationId={existing.id} stepCount={existing.steps?.length ?? 0} t={t} />
      ) : (
        <form noValidate onSubmit={(e) => e.preventDefault()} className="space-y-5" aria-label={t('pageTitle')}>
          <Progress step={step} t={t} onGo={(n) => setStep(n)} />

          {step === 0 ? <TriggerStep {...ctx} /> : null}
          {step === 1 ? <StepsStep {...ctx} /> : null}
          {step === 2 ? <TimingStep {...ctx} /> : null}
          {step === 3 ? <ReviewStep {...ctx} onDelete={existing ? () => setConfirmDelete(true) : undefined} /> : null}

          <div className="sticky bottom-0 -mx-4 flex flex-col gap-2 border-t bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 md:mx-0 md:rounded-xl md:border">
            <div className="flex gap-3">
              {step > 0 ? (
                <Button type="button" variant="outline" className="min-h-12 flex-1 text-base" onClick={() => goTo(step - 1)}>
                  <ArrowLeft aria-hidden /> {t('back')}
                </Button>
              ) : null}
              {step < 3 ? (
                <Button type="button" className="min-h-12 flex-1 text-base" onClick={() => void next()}>
                  {t('next')} <ArrowRight aria-hidden />
                </Button>
              ) : (
                <Button type="button" className="min-h-12 flex-1 text-base" onClick={() => void submit()} disabled={!canSave || isSubmitting || save.isPending}>
                  <Save aria-hidden /> {existing ? t('save') : t('saveNew')}
                </Button>
              )}
            </div>
            {step === 3 && !canSave ? <p className="text-center text-[15px] text-muted-foreground">{t('saveHint')}</p> : null}
          </div>
        </form>
      )}

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl">{t('deleteTitle')}</AlertDialogTitle>
            <AlertDialogDescription className="text-lg">{t('deleteDesc')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="grid grid-cols-2 gap-3">
            <AlertDialogCancel className="min-h-14 text-base">{t('deleteNo')}</AlertDialogCancel>
            <AlertDialogAction className="min-h-14 bg-destructive text-base text-destructive-foreground hover:bg-destructive/90" onClick={() => void doDelete()}>
              <Trash2 aria-hidden /> {t('deleteYes')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

/** Numbered progress dots with the step name beside each one. */
function Progress({ step, t, onGo }: { step: number; t: T; onGo: (n: number) => void }) {
  return (
    <ol className="grid grid-cols-4 gap-2" aria-label={t('stepOf', { n: step + 1, total: 4 })}>
      {WIZARD_LABEL.map((key, i) => {
        const done = i < step
        const current = i === step
        return (
          <li key={key}>
            <button
              type="button"
              aria-current={current ? 'step' : undefined}
              onClick={() => onGo(i)}
              className="flex w-full flex-col items-center gap-1 rounded-lg p-1 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <span
                className={cn(
                  'flex size-11 items-center justify-center rounded-full border-2 text-base font-bold',
                  current && 'border-primary bg-primary text-primary-foreground',
                  done && 'border-primary bg-primary/15 text-foreground',
                  !current && !done && 'border-border text-muted-foreground',
                )}
              >
                {done ? <CheckCircle2 className="size-5" aria-hidden /> : i + 1}
              </span>
              <span className={cn('text-center text-[15px] leading-tight', current ? 'font-semibold text-foreground' : 'text-muted-foreground')}>{t(key)}</span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}

function saveErrorText(t: T, err: unknown): string {
  if (err instanceof ApiError) {
    if (err.code === 'TEMPLATE_NOT_APPROVED') return t('errNotApproved')
    if (isColdStartError(err)) return getErrorMessage(err)
  }
  return t('errSaveFail')
}

