import { useState } from 'react'
import { format } from 'date-fns'
import { CalendarClock, CalendarDays, Clock, Globe, Zap } from 'lucide-react'

import { Popover, PopoverContent, PopoverTrigger } from '@/components/animate-ui/components/radix/popover'
import { RadioGroup, RadioGroupItem } from '@/components/animate-ui/components/radix/radio-group'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { formatInZone, localTimeZone, utcToZoned, zonedToUtc } from '../../campaignUtils'
import { scheduleIssue, type ScheduleState } from '../../wizard/wizardModel'

function toLocalDate(ymd: string): Date | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd)
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : undefined
}

export function StepSchedule({
  schedule,
  onChange,
  timeZone,
  showErrors,
}: {
  schedule: ScheduleState
  onChange: (s: ScheduleState) => void
  timeZone: string
  showErrors: boolean
}) {
  const [calendarOpen, setCalendarOpen] = useState(false)
  const localTz = localTimeZone()
  const when = schedule.mode === 'later' ? zonedToUtc(schedule.date, schedule.time, timeZone) : null
  const issue = scheduleIssue(schedule, timeZone)
  const todayInZone = toLocalDate(utcToZoned(new Date(), timeZone).date)
  const selectedDate = toLocalDate(schedule.date)

  const preset = (d: Date) => onChange({ mode: 'later', ...utcToZoned(d, timeZone) })
  const inOneHour = () => {
    const d = new Date(Date.now() + 60 * 60_000)
    d.setSeconds(0, 0)
    preset(d)
  }
  const tomorrowAt = (hhmm: string) => {
    const today = utcToZoned(new Date(), timeZone).date
    const base = zonedToUtc(today, hhmm, timeZone)
    if (base) preset(new Date(base.getTime() + 24 * 3600_000))
  }

  const OPTIONS = [
    { value: 'now', title: 'Send now', description: 'Starts right after launch, throttled to protect your quality rating.', icon: Zap },
    { value: 'later', title: 'Schedule for later', description: 'Pick a date and time in your workspace time zone.', icon: CalendarClock },
  ] as const

  return (
    <section className="flex flex-col gap-5 rounded-xl border bg-card p-5 shadow-xs sm:p-6">
      <div className="space-y-0.5">
        <h2 className="text-base font-semibold tracking-tight">When should it go out?</h2>
        <p className="text-sm text-muted-foreground">You can cancel a scheduled campaign any time before it starts.</p>
      </div>

      <RadioGroup
        value={schedule.mode}
        onValueChange={(v) => onChange({ ...schedule, mode: v as ScheduleState['mode'] })}
        className="grid gap-2 sm:grid-cols-2"
        aria-label="Send time"
      >
        {OPTIONS.map((o) => {
          const active = schedule.mode === o.value
          return (
            <label
              key={o.value}
              htmlFor={`sch-${o.value}`}
              className={cn(
                'flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50',
                active ? 'border-primary/50 bg-primary/5' : 'hover:bg-accent/50',
              )}
            >
              <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg', active ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground')}>
                <o.icon className="size-4" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{o.title}</span>
                <span className="block text-xs text-muted-foreground">{o.description}</span>
              </span>
              <RadioGroupItem id={`sch-${o.value}`} value={o.value} className="mt-0.5" />
            </label>
          )
        })}
      </RadioGroup>

      {schedule.mode === 'later' ? (
        <div className="flex flex-col gap-4 rounded-lg border bg-background/60 p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={showErrors && !!issue}>
              <FieldLabel htmlFor="sch-date">Date</FieldLabel>
              <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                <PopoverTrigger asChild>
                  <Button id="sch-date" type="button" variant="outline" className="w-full justify-start font-normal">
                    <CalendarDays className="text-muted-foreground" aria-hidden />
                    {selectedDate ? format(selectedDate, 'EEE, d MMM yyyy') : 'Pick a date'}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    defaultMonth={selectedDate}
                    disabled={todayInZone ? { before: todayInZone } : undefined}
                    onSelect={(d: Date | undefined) => {
                      if (!d) return
                      onChange({ ...schedule, date: format(d, 'yyyy-MM-dd') })
                      setCalendarOpen(false)
                    }}
                  />
                </PopoverContent>
              </Popover>
            </Field>
            <Field data-invalid={showErrors && !!issue}>
              <FieldLabel htmlFor="sch-time">Time</FieldLabel>
              <div className="relative">
                <Clock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input
                  id="sch-time"
                  type="time"
                  step={300}
                  value={schedule.time}
                  onChange={(e) => onChange({ ...schedule, time: e.target.value })}
                  className="pl-9 font-numeric"
                  aria-invalid={showErrors && !!issue}
                />
              </div>
            </Field>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={inOneHour}>
              In 1 hour
            </Button>
            <Button type="button" variant="secondary" size="sm" onClick={() => tomorrowAt('10:00')}>
              Tomorrow 10:00
            </Button>
            <Button type="button" variant="secondary" size="sm" onClick={() => tomorrowAt('18:00')}>
              Tomorrow 18:00
            </Button>
          </div>

          <div className="space-y-1.5 rounded-lg bg-muted/50 p-3 text-sm">
            <p className="flex items-start gap-2">
              <Globe className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span>
                <span className="font-medium">{when ? formatInZone(when, timeZone) : '—'}</span>
                <span className="block text-xs text-muted-foreground">Workspace time zone · {timeZone}</span>
              </span>
            </p>
            {when && formatInZone(when, localTz, false) !== formatInZone(when, timeZone, false) ? (
              <p className="pl-6 text-xs text-muted-foreground">
                That’s <span className="font-medium text-foreground">{formatInZone(when, localTz)}</span> in your time zone ({localTz}).
              </p>
            ) : null}
          </div>
          {showErrors && issue ? <FieldError>{issue}</FieldError> : issue && when ? <p className="text-xs text-warning">{issue}</p> : null}
        </div>
      ) : null}
    </section>
  )
}
