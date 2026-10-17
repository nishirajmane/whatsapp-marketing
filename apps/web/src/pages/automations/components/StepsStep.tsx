import { useState } from 'react'
import { useWatch, type FieldErrors } from 'react-hook-form'
import { ArrowDown, ArrowUp, Clock, LayoutTemplate, MessageSquare, OctagonX, Tag, Trash2 } from 'lucide-react'
import { Link } from 'react-router'

import { VariableMappingEditor, mappingForTemplate } from '@/components/shared/VariableMappingEditor'
import { WhatsAppPreview } from '@/components/shared/WhatsAppPreview'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import type { AutoKey, T } from '@/lib/i18n/automations'
import { AUTOMATION_MAX_STEPS, type AutomationStepType, type Template, type VariableMapping } from '@/lib/types'
import { cn } from '@/lib/utils'
import { describeStep, errorText, MAX_TEXT, blankStep, splitWait, stepsOutsideWindow, UNIT_MINUTES, type FormStep, type FormValues, type WaitUnit } from '../automationForm'
import { Help, Title, WindowNote } from './Bits'
import type { BuilderCtx } from './ctx'

const STEP_META: Record<AutomationStepType, { icon: typeof MessageSquare; label: AutoKey }> = {
  text: { icon: MessageSquare, label: 'stepMessage' },
  template: { icon: LayoutTemplate, label: 'stepApproved' },
  wait: { icon: Clock, label: 'stepWait' },
  tag: { icon: Tag, label: 'stepTag' },
  stop: { icon: OctagonX, label: 'stepStop' },
}
const ADDABLE: AutomationStepType[] = ['text', 'template', 'wait', 'tag', 'stop']

/** Reads a message from a RHF error node (array item or field). */
function fieldErr(node: unknown, field: string): string | undefined {
  if (!node || typeof node !== 'object') return undefined
  const child = (node as Record<string, unknown>)[field]
  if (child && typeof child === 'object' && 'message' in child) return (child as { message?: string }).message
  return undefined
}

export function StepsStep({ t, form, approved, approvedLoading, tags, tagName }: BuilderCtx) {
  const { control, setValue, formState } = form
  const steps = (useWatch({ control, name: 'steps' }) ?? []) as FormStep[]
  const outside = stepsOutsideWindow(steps)
  const errs = formState.errors.steps as FieldErrors<FormValues>['steps'] | undefined
  const listError = fieldErr(errs, 'message') ?? fieldErr(errs, 'root')
  const full = steps.length >= AUTOMATION_MAX_STEPS

  const setSteps = (next: FormStep[]) => setValue('steps', next, { shouldDirty: true, shouldValidate: formState.isSubmitted })
  const patch = (i: number, p: Partial<FormStep>) => setSteps(steps.map((s, j) => (j === i ? ({ ...s, ...p } as FormStep) : s)))
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir
    if (j < 0 || j >= steps.length) return
    const next = [...steps]
    ;[next[i], next[j]] = [next[j], next[i]]
    setSteps(next)
  }
  const remove = (i: number) => setSteps(steps.filter((_, j) => j !== i))
  const add = (type: AutomationStepType) => {
    if (full) return
    setSteps([...steps, blankStep(type)])
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold">{t('wizardStep2')}</h2>
        <Help>{t('stepsSub')}</Help>
      </div>

      {steps.length === 0 ? <p className="rounded-xl border border-dashed p-4 text-lg">{t('errSteps')}</p> : null}
      {listError ? <p className="text-[15px] font-medium text-destructive">{errorText(t, listError)}</p> : null}

      <ol className="space-y-4" aria-label={t('stepsSub')}>
        {steps.map((s, i) => {
          const Icon = STEP_META[s.type].icon
          return (
            <li key={s.key} className="rounded-xl border-2 bg-card p-4 shadow-xs md:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="flex size-11 items-center justify-center rounded-full bg-primary text-base font-bold text-primary-foreground" aria-hidden>
                    {i + 1}
                  </span>
                  <div>
                    <p className="text-sm text-muted-foreground">{t('stepNo', { n: i + 1 })}</p>
                    <p className="flex items-center gap-2 text-lg font-semibold">
                      <Icon className="size-5" aria-hidden />
                      {t(STEP_META[s.type].label)}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" className="min-h-12 px-3" onClick={() => move(i, -1)} disabled={i === 0}>
                    <ArrowUp aria-hidden /> {t('moveUp')}
                  </Button>
                  <Button type="button" variant="outline" className="min-h-12 px-3" onClick={() => move(i, 1)} disabled={i === steps.length - 1}>
                    <ArrowDown aria-hidden /> {t('moveDown')}
                  </Button>
                  <Button type="button" variant="outline" className="min-h-12 px-3 text-destructive hover:text-destructive" onClick={() => remove(i)}>
                    <Trash2 aria-hidden /> {t('removeStep')}
                  </Button>
                </div>
              </div>

              <div className="mt-4 space-y-3">
                {s.type === 'text' ? (
                  <TextEditor t={t} i={i} text={s.text} onChange={(text) => patch(i, { text } as Partial<FormStep>)} error={fieldErr(errs?.[i], 'text')} outside={outside.has(i)} />
                ) : null}
                {s.type === 'template' ? (
                  <TemplateEditor
                    t={t}
                    templateId={s.template_id}
                    variables={s.variables}
                    approved={approved}
                    loading={approvedLoading}
                    error={fieldErr(errs?.[i], 'template_id')}
                    onPick={(tpl) => patch(i, { template_id: tpl.id, variables: mappingForTemplate(tpl, s.variables) } as Partial<FormStep>)}
                    onVariables={(variables) => patch(i, { variables } as Partial<FormStep>)}
                  />
                ) : null}
                {s.type === 'wait' ? (
                  <WaitEditor t={t} minutes={s.minutes} error={fieldErr(errs?.[i], 'minutes')} onChange={(minutes) => patch(i, { minutes } as Partial<FormStep>)} />
                ) : null}
                {s.type === 'tag' ? (
                  <TagEditor t={t} i={i} tagId={s.tag_id} op={s.op} tags={tags} tagName={tagName} error={fieldErr(errs?.[i], 'tag_id')} onChange={(p) => patch(i, p as Partial<FormStep>)} />
                ) : null}
                {s.type === 'stop' ? <Help>{t('stopHelp')}</Help> : null}
              </div>
            </li>
          )
        })}
      </ol>

      <section aria-labelledby="add-step" className="space-y-3">
        <h3 id="add-step" className="text-lg font-semibold">
          {t('addStep')}
        </h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {ADDABLE.map((type) => {
            const Icon = STEP_META[type].icon
            return (
              <Button key={type} type="button" variant="outline" className="h-auto min-h-14 flex-col gap-1 py-3 text-base whitespace-normal" onClick={() => add(type)} disabled={full}>
                <Icon className="size-6" aria-hidden />
                {t(STEP_META[type].label)}
              </Button>
            )
          })}
        </div>
        <Help>{full ? t('errTooManySteps') : t('maxSteps')}</Help>
      </section>
    </div>
  )
}

function TextEditor({ t, i, text, onChange, error, outside }: { t: T; i: number; text: string; onChange: (s: string) => void; error?: string; outside: boolean }) {
  const id = `step-text-${i}`
  const over = text.length > MAX_TEXT
  return (
    <div className="space-y-3">
      {outside ? <WindowNote t={t} /> : null}
      <Title htmlFor={id} t={t}>
        {t('writeMessage')}
      </Title>
      <Textarea
        id={id}
        value={text}
        onChange={(e) => onChange(e.target.value)}
        rows={5}
        aria-invalid={!!error}
        className="min-h-40 resize-y text-lg leading-relaxed"
        placeholder={'Namaste! 🙏\n\nHamare price ke liye PRICE likhiye.'}
      />
      <div className="flex flex-wrap items-start justify-between gap-2">
        {error ? <p className="text-[15px] font-medium text-destructive">{errorText(t, error)}</p> : <Help>{t('messageHelp')}</Help>}
        <span className={cn('shrink-0 text-[15px] tabular-nums text-muted-foreground', over && 'font-semibold text-destructive')}>{t('chars', { n: text.length.toLocaleString() })}</span>
      </div>
      {text.trim() ? (
        <div className="space-y-1">
          <p className="text-[15px] font-medium text-muted-foreground">{t('howItLooks')}</p>
          <WhatsAppPreview components={[{ type: 'BODY', text }]} frame={false} highlightPlaceholders={false} useExamples={false} />
        </div>
      ) : null}
    </div>
  )
}

function TemplateEditor({
  t,
  templateId,
  variables,
  approved,
  loading,
  error,
  onPick,
  onVariables,
}: {
  t: T
  templateId: string
  variables: VariableMapping
  approved: Template[] | undefined
  loading: boolean
  error?: string
  onPick: (tpl: Template) => void
  onVariables: (v: VariableMapping) => void
}) {
  const current = approved?.find((x) => x.id === templateId) ?? null
  if (loading) return <Skeleton className="h-12 w-full rounded-lg" />
  if (!approved?.length) {
    return (
      <div className="space-y-2">
        <p className="text-lg font-medium">{t('noApproved')}</p>
        <Help>
          {t('makeApproved')}{' '}
          <Link to="/templates" className="font-semibold text-primary-ink underline">
            Templates
          </Link>
        </Help>
      </div>
    )
  }
  return (
    <div className="space-y-3">
      <Title t={t}>{t('chooseApproved')}</Title>
      <Select value={templateId || undefined} onValueChange={(id) => {
        const tpl = approved.find((x) => x.id === id)
        if (tpl) onPick(tpl)
      }}>
        <SelectTrigger className="h-12 w-full text-lg" aria-invalid={!!error} aria-label={t('chooseApproved')}>
          <SelectValue placeholder={t('chooseApproved')} />
        </SelectTrigger>
        <SelectContent className="max-h-72">
          {approved.map((x) => (
            <SelectItem key={x.id} value={x.id} className="text-base">
              {x.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error ? <p className="text-[15px] font-medium text-destructive">{errorText(t, error)}</p> : null}
      {current ? (
        <div className="space-y-2">
          <p className="text-lg font-semibold">{t('fillDetails')}</p>
          <VariableMappingEditor template={current} value={variables} onChange={onVariables} />
        </div>
      ) : null}
    </div>
  )
}

function WaitEditor({ t, minutes, error, onChange }: { t: T; minutes: number; error?: string; onChange: (m: number) => void }) {
  const initial = splitWait(minutes)
  const [amount, setAmount] = useState(() => String(initial.amount))
  const [unit, setUnit] = useState<WaitUnit>(initial.unit)
  const units: WaitUnit[] = ['minutes', 'hours', 'days']
  const unitWord = (u: WaitUnit) => (u === 'minutes' ? t('unitMinutes') : u === 'hours' ? t('unitHours') : t('unitDays'))

  const commit = (a: string, u: WaitUnit) => {
    const n = Number(a)
    onChange(a.trim() !== '' && Number.isInteger(n) ? n * UNIT_MINUTES[u] : Number.NaN)
  }

  return (
    <div className="space-y-2">
      <Title t={t}>{t('waitFor')}</Title>
      <div className="flex flex-wrap gap-3">
        <Input
          type="number"
          inputMode="numeric"
          min={1}
          aria-label={t('waitFor')}
          aria-invalid={!!error}
          value={amount}
          onChange={(e) => {
            setAmount(e.target.value)
            commit(e.target.value, unit)
          }}
          className="h-12 w-32 text-lg tabular-nums"
        />
        <Select
          value={unit}
          onValueChange={(u) => {
            setUnit(u as WaitUnit)
            commit(amount, u as WaitUnit)
          }}
        >
          <SelectTrigger className="h-12 min-w-40 text-lg" aria-label={t('waitFor')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {units.map((u) => (
              <SelectItem key={u} value={u} className="text-base">
                {unitWord(u)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {error ? <p className="text-[15px] font-medium text-destructive">{errorText(t, error)}</p> : null}
    </div>
  )
}

function TagEditor({
  t,
  i,
  tagId,
  op,
  tags,
  tagName,
  error,
  onChange,
}: {
  t: T
  i: number
  tagId: string
  op: 'add' | 'remove'
  tags: BuilderCtx['tags']
  tagName: BuilderCtx['tagName']
  error?: string
  onChange: (p: { tag_id?: string; op?: 'add' | 'remove' }) => void
}) {
  return (
    <div className="space-y-3">
      <Title t={t}>{t('tagAction')}</Title>
      <div role="radiogroup" aria-label={t('tagAction')} className="grid grid-cols-2 gap-2">
        {(['add', 'remove'] as const).map((o) => (
          <button
            key={o}
            type="button"
            role="radio"
            aria-checked={op === o}
            onClick={() => onChange({ op: o })}
            className={cn(
              'min-h-12 rounded-xl border-2 px-3 text-base font-semibold transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
              op === o ? 'border-primary bg-primary/10' : 'border-border hover:bg-accent/40',
            )}
          >
            {o === 'add' ? t('tagAdd') : t('tagRemove')}
          </button>
        ))}
      </div>
      {tags.length ? (
        <Select value={tagId || undefined} onValueChange={(id) => onChange({ tag_id: id })}>
          <SelectTrigger className="h-12 w-full text-lg" aria-invalid={!!error} aria-label={t('chooseTag')} id={`step-tag-${i}`}>
            <SelectValue placeholder={t('chooseTag')} />
          </SelectTrigger>
          <SelectContent>
            {tags.map((tg) => (
              <SelectItem key={tg.id} value={tg.id} className="text-base">
                {tg.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <Help>
          {t('tagEmpty')}{' '}
          <Link to="/contacts" className="font-semibold text-primary-ink underline">
            Contacts
          </Link>
        </Help>
      )}
      {error ? <p className="text-[15px] font-medium text-destructive">{errorText(t, error)}</p> : tagId ? <Help>{describeStep(t, { type: 'tag', tag_id: tagId, op }, tagName)}</Help> : null}
    </div>
  )
}

