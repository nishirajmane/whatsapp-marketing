import { Controller, useWatch } from 'react-hook-form'
import { CheckCircle2, Clock, PauseCircle, Trash2 } from 'lucide-react'

import { MappedTemplatePreview } from '@/components/shared/VariableMappingEditor'
import { WhatsAppPreview } from '@/components/shared/WhatsAppPreview'
import { Button } from '@/components/ui/button'
import { useWorkspace } from '@/hooks/useWorkspace'
import { SAMPLE_CONTACT } from '@/lib/variables'
import { cn } from '@/lib/utils'
import { describeStep, stepsOutsideWindow, summarize, waitLabel, type FormStep } from '../automationForm'
import { Card, Help, WindowNote } from './Bits'
import type { BuilderCtx } from './ctx'
import { DAY_NAMES, STEP_ICON } from './stepIcons'


type Props = BuilderCtx & { onDelete?: () => void }

export function ReviewStep({ t, lang, form, approved, tagName, onDelete }: Props) {
  const { control } = form
  const { whatsapp } = useWorkspace()
  const [triggerType, keywords, matchType, tagId, steps, cooldown, bhEnabled, bhDays, bhStart, bhEnd] = useWatch({
    control,
    name: ['trigger_type', 'keywords', 'match_type', 'trigger_tag_id', 'steps', 'cooldown_hours', 'bh_enabled', 'bh_days', 'bh_start', 'bh_end'],
  })
  const list = (steps ?? []) as FormStep[]
  const outside = stepsOutsideWindow(list)
  const names = DAY_NAMES[lang]
  const dayText = [...(bhDays ?? [])]
    .sort((a, b) => a - b)
    .map((d) => names[d - 1])
    .join(', ')
  const businessName = whatsapp.account?.verified_name

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold">{t('wizardStep4')}</h2>
        <Help>{t('reviewSub')}</Help>
      </div>

      <Card>
        <Controller
          control={control}
          name="is_active"
          render={({ field }) => (
            <div role="radiogroup" aria-label={t('statusLabel')} className="grid gap-2 sm:grid-cols-2">
              {[
                { v: true, label: t('activeOn'), icon: CheckCircle2, tone: 'text-success' },
                { v: false, label: t('activeOff'), icon: PauseCircle, tone: 'text-muted-foreground' },
              ].map((o) => (
                <button
                  key={String(o.v)}
                  type="button"
                  role="radio"
                  aria-checked={field.value === o.v}
                  onClick={() => field.onChange(o.v)}
                  className={cn(
                    'flex min-h-14 items-center gap-3 rounded-xl border-2 px-4 text-lg font-semibold transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                    field.value === o.v ? 'border-primary bg-primary/10' : 'border-border hover:bg-accent/40',
                  )}
                >
                  <o.icon className={cn('size-6 shrink-0', o.tone)} aria-hidden />
                  {o.label}
                </button>
              ))}
            </div>
          )}
        />
      </Card>

      <Card className="bg-muted/40">
        <p className="text-lg font-semibold">{t('sentenceHead')}</p>
        <p className="text-xl leading-relaxed font-medium" aria-live="polite">
          {summarize(t, { trigger_type: triggerType, keywords, match_type: matchType, trigger_tag_id: tagId, steps: list }, tagName)}
        </p>
        <div className="space-y-1 text-[17px]">
          <p className="flex items-center gap-2">
            <Clock className="size-5 shrink-0" aria-hidden />
            {cooldown ? t('cooldownSummary', { x: `${cooldown} ${t('cooldownUnit')}` }) : t('cooldownNone')}
          </p>
          <p className="flex items-center gap-2">
            <Clock className="size-5 shrink-0" aria-hidden />
            {bhEnabled ? t('bhSummary', { days: dayText, from: bhStart, to: bhEnd }) : t('bhAny')}
          </p>
        </div>
      </Card>

      <section aria-labelledby="each-msg" className="space-y-3">
        <h3 id="each-msg" className="text-lg font-semibold">
          {t('eachMessage')}
        </h3>
        <ol className="space-y-3">
          {list.map((s, i) => {
            const Icon = STEP_ICON[s.type]
            const tpl = s.type === 'template' ? approved?.find((x) => x.id === s.template_id) : undefined
            return (
              <li key={s.key} className="space-y-2 rounded-xl border bg-card p-4">
                <p className="flex items-center gap-2 text-base font-semibold">
                  <span className="flex size-8 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground" aria-hidden>
                    {i + 1}
                  </span>
                  <Icon className="size-5" aria-hidden />
                  {t('stepNo', { n: i + 1 })}: {describeStep(t, s, tagName)}
                </p>
                {s.type === 'text' ? (
                  <>
                    {outside.has(i) ? <WindowNote t={t} /> : null}
                    <WhatsAppPreview components={[{ type: 'BODY', text: s.text }]} frame={false} highlightPlaceholders={false} useExamples={false} businessName={businessName} />
                  </>
                ) : null}
                {s.type === 'template' ? (
                  tpl ? (
                    <MappedTemplatePreview template={tpl} mapping={s.variables} contact={SAMPLE_CONTACT} businessName={businessName} />
                  ) : (
                    <Help>{t('errNotApproved')}</Help>
                  )
                ) : null}
                {s.type === 'wait' ? <Help>{t('waitShow', { x: waitLabel(t, s.minutes) })}</Help> : null}
              </li>
            )
          })}
        </ol>
      </section>

      {onDelete ? (
        <div className="pt-2">
          <Button type="button" variant="outline" className="min-h-12 w-full text-destructive hover:text-destructive" onClick={onDelete}>
            <Trash2 aria-hidden /> {t('del')}
          </Button>
        </div>
      ) : null}
    </div>
  )
}
