import { useInvalidatePlan, usePlanUsage } from '@/hooks/usePlanUsage'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { AlertTriangle, ArrowLeft, ArrowRight, CalendarClock, Check, CloudOff, Loader2, Rocket } from 'lucide-react'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { ConnectionGate } from '@/components/shared/ConnectionGate'
import { PageHeader } from '@/components/shared/PageHeader'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { useDebounce } from '@/hooks/useDebounce'
import { useWorkspace } from '@/hooks/useWorkspace'
import { api, getErrorMessage } from '@/lib/api'
import { formatNumber, formatRelative } from '@/lib/format'
import { qk } from '@/lib/queryKeys'
import type { Template } from '@/lib/types'
import { useTemplates } from '@/pages/templates/useTemplates'
import { campaignErrorMessage, formatInZone } from '../../campaignUtils'
import { useAudienceCount, useContactSamples, useSaveDraft, useTagOptions } from '../../useCampaigns'
import {
  initMapping,
  isStepKey,
  mappingIssues,
  SAMPLE_ID,
  scheduledAtIso,
  scheduleIssue,
  STEPS,
  stepIssues,
  toPayload,
  type StepKey,
  type WizardState,
} from '../../wizard/wizardModel'
import { StepAudience } from './StepAudience'
import { StepDetails } from './StepDetails'
import { StepReview, type ComplianceItem } from './StepReview'
import { StepSchedule } from './StepSchedule'
import { StepTemplate } from './StepTemplate'
import { WizardStepper } from './WizardStepper'

type SaveState = 'idle' | 'saving' | 'saved' | 'error'

function SaveIndicator({ state, savedAt }: { state: SaveState; savedAt: Date | null }) {
  const [, force] = useState(0)
  useEffect(() => {
    const t = setInterval(() => force((n) => n + 1), 30_000)
    return () => clearInterval(t)
  }, [])
  return (
    <span className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full border bg-card px-3 text-xs text-muted-foreground" role="status" aria-live="polite">
      {state === 'saving' ? (
        <>
          <Loader2 className="size-3.5 animate-spin" aria-hidden /> Saving…
        </>
      ) : state === 'saved' ? (
        <>
          <Check className="size-3.5 text-success" aria-hidden /> Draft saved{savedAt ? ` · ${formatRelative(savedAt)}` : ''}
        </>
      ) : state === 'error' ? (
        <>
          <CloudOff className="size-3.5 text-destructive" aria-hidden /> Not saved
        </>
      ) : (
        'Not saved yet'
      )}
    </span>
  )
}

export function CampaignWizard({
  initial,
  initialId,
  mode,
  onCreated,
}: {
  initial: WizardState
  initialId: string | null
  /** 'new' keeps the draft id in `?draft=`; 'edit' lives at /campaigns/:id/edit */
  mode: 'new' | 'edit'
  onCreated: (id: string) => void
}) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { workspace, workspaceId, whatsapp } = useWorkspace()
  const { messagesRemaining, usage: planUsage } = usePlanUsage()
  const invalidatePlan = useInvalidatePlan()
  const timeZone = workspace?.timezone || 'UTC'
  const [params, setParams] = useSearchParams()

  const [state, setState] = useState<WizardState>(initial)
  const [draftId, setDraftId] = useState<string | null>(initialId)
  const [previewContactId, setPreviewContactId] = useState(SAMPLE_ID)
  const [attempted, setAttempted] = useState<Partial<Record<StepKey, number>>>({})
  const [confirmed, setConfirmed] = useState(false)
  const [launching, setLaunching] = useState(false)
  const [launchError, setLaunchError] = useState<ReturnType<typeof campaignErrorMessage> | null>(null)

  const templates = useTemplates()
  const samples = useContactSamples()
  const tags = useTagOptions()
  const debouncedAudience = useDebounce(state.audience, 300)
  const count = useAudienceCount(debouncedAudience)
  const template: Template | null = templates.data?.find((t) => t.id === state.templateId) ?? null

  // ───────── step routing (URL state) ─────────
  const rawStep = params.get('step')
  const step: StepKey = isStepKey(rawStep) ? rawStep : 'details'
  const stepIndex = STEPS.findIndex((s) => s.key === step)
  const ctx = { template, timeZone, audienceCount: count.data }
  const issues = STEPS.map((s) => stepIssues(s.key, state, ctx))
  const templatesReady = !state.templateId || !templates.isPending
  const firstInvalid = issues.findIndex((x, i) => x.length > 0 && i < STEPS.length - 1)
  const maxReachable = firstInvalid === -1 ? STEPS.length - 1 : firstInvalid
  // Furthest step visited: loaded drafts may jump anywhere valid; new ones advance step by step.
  const [furthest, setFurthest] = useState(initialId ? STEPS.length - 1 : 0)
  useEffect(() => setFurthest((f) => Math.max(f, stepIndex)), [stepIndex])
  const reachable = new Set(STEPS.filter((_, i) => i <= Math.min(maxReachable, furthest)).map((s) => s.key))
  const completed = new Set(
    STEPS.filter((_, i) => i < STEPS.length - 1 && i <= furthest && i <= maxReachable && issues[i]!.length === 0).map((s) => s.key),
  )

  const setStep = useCallback(
    (next: StepKey, replace = false) => {
      setParams(
        (prev) => {
          const p = new URLSearchParams(prev)
          if (next === 'details') p.delete('step')
          else p.set('step', next)
          return p
        },
        { replace },
      )
    },
    [setParams],
  )

  // Deep link to a later step that isn't reachable yet → clamp.
  useEffect(() => {
    if (templatesReady && stepIndex > maxReachable) setStep(STEPS[maxReachable]!.key, true)
  }, [templatesReady, stepIndex, maxReachable, setStep])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [step])

  // Size the mapping to the template once it is known (preselected / loaded drafts).
  const templateKey = template?.id
  useEffect(() => {
    if (!template) return
    setState((s) => {
      const next = initMapping(template, s.variables)
      return JSON.stringify(next) === JSON.stringify(s.variables) ? s : { ...s, variables: next }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templateKey])

  // ───────── autosave ─────────
  const save = useSaveDraft()
  const [saveState, setSaveState] = useState<SaveState>(initialId ? 'saved' : 'idle')
  const [savedAt, setSavedAt] = useState<Date | null>(null)
  const stateRef = useRef(state)
  stateRef.current = state
  const idRef = useRef(draftId)
  const lastSaved = useRef<string | null>(initialId ? JSON.stringify(toPayload(initial, timeZone)) : null)
  const inflight = useRef<Promise<string | null> | null>(null)
  const saveRef = useRef(save.mutateAsync)
  saveRef.current = save.mutateAsync

  const persist = useCallback(async (): Promise<string | null> => {
    if (inflight.current) await inflight.current.catch(() => null)
    const payload = toPayload(stateRef.current, timeZone)
    const json = JSON.stringify(payload)
    const id = idRef.current
    if (id && json === lastSaved.current) return id
    const run = (async () => {
      setSaveState('saving')
      try {
        const row = await saveRef.current({ id, payload })
        if (!row) {
          setSaveState('error')
          toast.error('This campaign is no longer a draft')
          if (id) navigate(`/campaigns/${id}`, { replace: true })
          return null
        }
        lastSaved.current = json
        if (!id) {
          idRef.current = row.id
          setDraftId(row.id)
          onCreated(row.id)
          if (mode === 'new') {
            setParams(
              (prev) => {
                const p = new URLSearchParams(prev)
                p.set('draft', row.id)
                p.delete('templateId')
                return p
              },
              { replace: true },
            )
          }
        }
        setSaveState('saved')
        setSavedAt(new Date())
        return row.id
      } catch (err) {
        setSaveState('error')
        throw err
      }
    })()
    inflight.current = run
    try {
      return await run
    } finally {
      if (inflight.current === run) inflight.current = null
    }
  }, [timeZone, navigate, onCreated, mode, setParams])

  const payloadJson = JSON.stringify(toPayload(state, timeZone))
  useEffect(() => {
    if (!draftId || payloadJson === lastSaved.current) return
    const t = setTimeout(() => {
      persist().catch((err) => toast.error('Couldn’t save draft', { description: getErrorMessage(err) }))
    }, 900)
    return () => clearTimeout(t)
  }, [payloadJson, draftId, persist])

  // Flush pending edits when leaving the wizard.
  useEffect(
    () => () => {
      if (idRef.current && JSON.stringify(toPayload(stateRef.current, timeZone)) !== lastSaved.current) void persist().catch(() => null)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  // ───────── navigation ─────────
  const [advancing, setAdvancing] = useState(false)
  const goNext = async () => {
    const current = issues[stepIndex] ?? []
    if (current.length) {
      setAttempted((a) => ({ ...a, [step]: (a[step] ?? 0) + 1 }))
      toast.error(current[0]!)
      return
    }
    setAdvancing(true)
    try {
      await persist()
      setStep(STEPS[stepIndex + 1]!.key)
    } catch (err) {
      toast.error('Couldn’t save draft', { description: getErrorMessage(err) })
    } finally {
      setAdvancing(false)
    }
  }
  const goBack = () => (stepIndex > 0 ? setStep(STEPS[stepIndex - 1]!.key) : navigate('/campaigns'))

  const onSelectTemplate = (t: Template) =>
    setState((s) => ({ ...s, templateId: t.id, variables: initMapping(t, s.templateId === t.id ? s.variables : undefined) }))

  const onDetailsChange = useCallback((v: { name: string; description: string }) => setState((s) => ({ ...s, ...v })), [])

  // ───────── launch ─────────
  const schedIssue = scheduleIssue(state.schedule, timeZone)
  const checklist: ComplianceItem[] = [
    {
      label: 'Template is approved by Meta',
      ok: template?.status === 'APPROVED',
      detail: template && template.status !== 'APPROVED' ? `Current status: ${template.status}` : undefined,
    },
    { label: 'All variables are mapped', ok: !!template && mappingIssues(template, state.variables).length === 0, detail: template ? mappingIssues(template, state.variables)[0] : undefined },
    {
      label: 'Audience has eligible contacts',
      ok: (count.data ?? 0) > 0,
      detail: count.data === 0 ? 'No opted-in contacts match — widen the audience.' : count.data ? `${formatNumber(count.data)} recipients` : undefined,
    },
    { label: 'Opted-out contacts are excluded automatically', ok: true },
    { label: state.schedule.mode === 'now' ? 'Sends immediately' : 'Schedule is at least 5 minutes ahead', ok: !schedIssue, detail: schedIssue ?? undefined },
    { label: 'WhatsApp number connected', ok: whatsapp.isConnected, detail: whatsapp.isConnected ? undefined : 'Connect it in Settings → WhatsApp.' },
  ]
  const overPlan =
    messagesRemaining !== null && typeof count.data === 'number' && count.data > messagesRemaining
      ? `This audience has ${formatNumber(count.data)} recipients but your free trial has only ${formatNumber(messagesRemaining)} message${messagesRemaining === 1 ? '' : 's'} left (${planUsage?.messages_used ?? 0} of ${planUsage?.messages_limit ?? 100} used). Shrink the audience or upgrade to Pro to launch.`
      : null
  if (overPlan) checklist.push({ label: 'Within your plan’s message allowance', ok: false, detail: 'Trial limit would be exceeded.' })
  const canLaunch = checklist.every((c) => c.ok) && confirmed && !launching

  const launch = async () => {
    setLaunchError(null)
    setLaunching(true)
    try {
      const id = await persist()
      if (!id) return
      const scheduledAt = scheduledAtIso(state.schedule, timeZone)
      const { campaign } = await api.campaigns.launch(id, scheduledAt)
      if (workspaceId) {
        queryClient.setQueryData(qk.campaign(workspaceId, id), campaign)
        void queryClient.invalidateQueries({ queryKey: qk.campaigns(workspaceId) })
        void queryClient.invalidateQueries({ queryKey: qk.dashboard(workspaceId) })
      }
      invalidatePlan()
      toast.success(campaign.status === 'scheduled' ? `Scheduled for ${formatInZone(campaign.scheduled_at, timeZone)}` : 'Campaign launched', {
        description: `${formatNumber(campaign.total_recipients)} recipients`,
      })
      navigate(`/campaigns/${id}`, { replace: true })
    } catch (err) {
      setLaunchError(campaignErrorMessage(err))
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } finally {
      setLaunching(false)
    }
  }

  const errorAction = launchError?.action
  const isLast = step === 'review'
  const later = state.schedule.mode === 'later'

  return (
    <>
      <PageHeader
        eyebrow={
          <Link to="/campaigns" className="inline-flex items-center gap-1 rounded-sm hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
            <ArrowLeft className="size-3.5" aria-hidden /> Campaigns
          </Link>
        }
        title={state.name.trim() || (mode === 'edit' ? 'Edit campaign' : 'New campaign')}
        description="Pick a template, personalise it, choose your audience and schedule."
        actions={<SaveIndicator state={saveState} savedAt={savedAt} />}
      />

      <ConnectionGate mode="banner" feature="launch campaigns">
        <div className="flex flex-col gap-6">
          <WizardStepper current={step} reachable={reachable} completed={completed} onSelect={(s) => setStep(s)} />

          {launchError ? (
            <Alert variant="destructive" className="border-destructive/30 bg-destructive/5">
              <AlertTriangle />
              <AlertTitle>{launchError.title}</AlertTitle>
              <AlertDescription className="flex flex-col items-start gap-2">
                {launchError.description}
                {errorAction ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      if (errorAction === 'settings') navigate('/settings?tab=whatsapp')
                      else if (errorAction === 'plan') navigate('/settings?tab=plan')
                      else if (errorAction === 'reload') window.location.reload()
                      else setStep(errorAction)
                    }}
                  >
                    {errorAction === 'settings' ? 'Open Settings' : errorAction === 'plan' ? 'Upgrade to Pro' : errorAction === 'reload' ? 'Reload' : `Go to ${errorAction}`}
                  </Button>
                ) : null}
              </AlertDescription>
            </Alert>
          ) : null}

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
            >
              {step === 'details' ? (
                <StepDetails
                  name={state.name}
                  description={state.description}
                  onChange={onDetailsChange}
                  attempted={attempted.details ?? 0}
                  onEnter={() => void goNext()}
                />
              ) : step === 'template' ? (
                <StepTemplate
                  templates={templates.data}
                  loading={templates.isPending}
                  templateId={state.templateId}
                  mapping={state.variables}
                  onSelectTemplate={onSelectTemplate}
                  onMappingChange={(variables) => setState((s) => ({ ...s, variables }))}
                  attributeKeys={samples.data?.attributeKeys ?? []}
                  samples={samples.data?.samples}
                  previewContactId={previewContactId}
                  onPreviewContactChange={setPreviewContactId}
                  showErrors={!!attempted.template}
                />
              ) : step === 'audience' ? (
                <StepAudience
                  audience={state.audience}
                  onChange={(audience) => setState((s) => ({ ...s, audience }))}
                  tags={tags.data}
                  tagsLoading={tags.isPending}
                  count={count.data}
                  countLoading={count.isFetching || debouncedAudience !== state.audience}
                  countError={count.isError}
                  showErrors={!!attempted.audience}
                />
              ) : step === 'schedule' ? (
                <StepSchedule
                  schedule={state.schedule}
                  onChange={(schedule) => setState((s) => ({ ...s, schedule }))}
                  timeZone={timeZone}
                  showErrors={!!attempted.schedule}
                />
              ) : (
                <StepReview
                  state={state}
                  template={template}
                  tags={tags.data}
                  audienceCount={count.data}
                  countLoading={count.isFetching}
                  timeZone={timeZone}
                  samples={samples.data?.samples}
                  previewContactId={previewContactId}
                  onPreviewContactChange={setPreviewContactId}
                  onEdit={(s) => setStep(s)}
                  ensureSaved={persist}
                  checklist={checklist}
                  confirmed={confirmed}
                  onConfirmedChange={setConfirmed}
                  workspaceName={workspace?.name ?? 'your business'}
                  planWarning={overPlan}
                />
              )}
            </motion.div>
          </AnimatePresence>

          <div className="sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] z-10 flex items-center justify-between gap-2 rounded-xl border bg-card/95 p-3 shadow-lg backdrop-blur md:bottom-4">
            <Button type="button" variant="ghost" onClick={goBack}>
              <ArrowLeft /> {stepIndex === 0 ? 'Cancel' : 'Back'}
            </Button>
            <span className="hidden font-numeric text-xs text-muted-foreground sm:block">
              Step {stepIndex + 1} of {STEPS.length}
            </span>
            {isLast ? (
              <ConfirmDialog
                trigger={
                  <Button type="button" disabled={!canLaunch}>
                    {launching ? <Spinner /> : later ? <CalendarClock /> : <Rocket />}
                    {later ? 'Schedule campaign' : 'Launch campaign'}
                  </Button>
                }
                variant="default"
                title={later ? 'Schedule this campaign?' : 'Launch this campaign now?'}
                description={
                  later
                    ? `It will be sent to about ${formatNumber(count.data ?? 0)} contacts on ${formatInZone(scheduledAtIso(state.schedule, timeZone), timeZone)}. You can cancel it until then.`
                    : `It will start sending to about ${formatNumber(count.data ?? 0)} contacts right away. You can cancel while it’s sending, but messages already sent can’t be recalled.`
                }
                confirmLabel={later ? 'Schedule' : 'Launch now'}
                onConfirm={launch}
                confirmDisabled={!canLaunch}
              />
            ) : (
              <Button type="button" onClick={() => void goNext()} disabled={advancing}>
                {advancing ? <Spinner /> : null}
                Continue <ArrowRight data-icon="inline-end" />
              </Button>
            )}
          </div>
        </div>
      </ConnectionGate>
    </>
  )
}
