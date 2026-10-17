import { Controller, useWatch } from 'react-hook-form'
import { Clock, Globe } from 'lucide-react'

import { Input } from '@/components/ui/input'
import { DAY_NAMES } from './stepIcons'
import { Card, Help, Title } from './Bits'
import { errorText } from '../automationForm'
import { cn } from '@/lib/utils'
import type { BuilderCtx } from './ctx'


export function TimingStep({ t, lang, form }: BuilderCtx) {
  const { control, register, formState } = form
  const [enabled, cooldown] = useWatch({ control, name: ["bh_enabled", "cooldown_hours"] })
  const err = formState.errors

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold">{t('wizardStep3')}</h2>
        <Help>{t('timingSub')}</Help>
      </div>

      <Card>
        <Title htmlFor="cooldown" t={t}>
          {t('cooldownLabel')}
        </Title>
        <div className="flex flex-wrap items-center gap-3">
          <Input
            id="cooldown"
            type="number"
            inputMode="numeric"
            min={0}
            max={720}
            aria-invalid={!!err.cooldown_hours}
            className="h-12 w-32 text-lg tabular-nums"
            {...register('cooldown_hours', { valueAsNumber: true })}
          />
          <span className="text-lg">{t('cooldownUnit')}</span>
        </div>
        {err.cooldown_hours ? (
          <p className="text-[15px] font-medium text-destructive">{errorText(t, err.cooldown_hours.message)}</p>
        ) : (
          <Help>
            {t('cooldownHelp')} {cooldown === 0 ? t('cooldownZero') : null}
          </Help>
        )}
      </Card>

      <Card>
        <Title t={t} hint="hoursHelp">
          {t('hoursLabel')}
        </Title>
        <Controller
          control={control}
          name="bh_enabled"
          render={({ field }) => (
            <div role="radiogroup" aria-label={t('hoursLabel')} className="grid gap-2 sm:grid-cols-2">
              {[
                { v: false, label: t('hoursOff'), icon: Globe },
                { v: true, label: t('hoursOn'), icon: Clock },
              ].map((o) => (
                <button
                  key={String(o.v)}
                  type="button"
                  role="radio"
                  aria-checked={field.value === o.v}
                  onClick={() => field.onChange(o.v)}
                  className={cn(
                    'flex min-h-14 items-center gap-3 rounded-xl border-2 px-4 text-left text-lg font-semibold transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                    field.value === o.v ? 'border-primary bg-primary/10' : 'border-border hover:bg-accent/40',
                  )}
                >
                  <o.icon className="size-6 shrink-0" aria-hidden />
                  {o.label}
                </button>
              ))}
            </div>
          )}
        />

        {enabled ? (
          <div className="space-y-4 rounded-xl bg-muted/50 p-4">
            <div className="space-y-2">
              <p className="text-lg font-semibold">{t('days')}</p>
              <Controller
                control={control}
                name="bh_days"
                render={({ field }) => (
                  <div className="grid grid-cols-7 gap-1.5">
                    {DAY_NAMES[lang].map((name, idx) => {
                      const iso = idx + 1
                      const on = field.value.includes(iso)
                      return (
                        <button
                          key={iso}
                          type="button"
                          aria-pressed={on}
                          aria-label={name}
                          onClick={() => field.onChange(on ? field.value.filter((d) => d !== iso) : [...field.value, iso])}
                          className={cn(
                            'min-h-12 rounded-lg border-2 text-[15px] font-semibold transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                            on ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background hover:bg-accent/40',
                          )}
                        >
                          {name}
                        </button>
                      )
                    })}
                  </div>
                )}
              />
              {err.bh_days ? <p className="text-[15px] font-medium text-destructive">{errorText(t, err.bh_days.message)}</p> : null}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="bh-start" className="text-lg font-semibold">
                  {t('from')}
                </label>
                <Input id="bh-start" type="time" aria-invalid={!!err.bh_start} className="h-12 text-lg" {...register('bh_start')} />
              </div>
              <div className="space-y-1">
                <label htmlFor="bh-end" className="text-lg font-semibold">
                  {t('to')}
                </label>
                <Input id="bh-end" type="time" aria-invalid={!!err.bh_end} className="h-12 text-lg" {...register('bh_end')} />
              </div>
            </div>
            {err.bh_end ? <p className="text-[15px] font-medium text-destructive">{errorText(t, err.bh_end.message)}</p> : null}
            <Help>{t('timezoneNote')}</Help>
          </div>
        ) : null}
      </Card>

      <Card>
        <Title t={t} hint="optInInfo">
          {t('optTitle')}
        </Title>
      </Card>
    </div>
  )
}
