import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { zodResolver } from '@hookform/resolvers/zod'
import { AlertTriangle, Clock, Flame, Lock, RotateCcw, Save } from 'lucide-react'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { toast } from 'sonner'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { usePacing } from '@/hooks/usePacing'
import { useWorkspace } from '@/hooks/useWorkspace'
import { api, getErrorMessage, type PacingSettings } from '@/lib/api'
import { formatNumber } from '@/lib/format'
import { qk } from '@/lib/queryKeys'
import { cn } from '@/lib/utils'
import { SettingsSection } from './SettingsSection'

const DEFAULTS = { daily_limit: 50, warmup_enabled: false, frequency_cap_hours: 72 } as const

const schema = z.object({
  daily_limit: z
    .number({ error: 'Enter a whole number' })
    .int('Use a whole number')
    .min(1, 'Must be at least 1 a day')
    .max(1000, 'Must be 1,000 a day or less'),
  warmup_enabled: z.boolean(),
  frequency_cap_hours: z
    .number({ error: 'Enter a whole number of hours' })
    .int('Use a whole number of hours')
    .min(0, 'Use 0 to turn the cap off')
    .max(720, 'Must be 720 hours (30 days) or less'),
})
type Values = z.infer<typeof schema>

function toValues(p: PacingSettings): Values {
  return { daily_limit: p.daily_limit, warmup_enabled: p.warmup_enabled, frequency_cap_hours: p.frequency_cap_hours }
}

/** Settings → Sending: today's send count, daily limit, warm-up and frequency cap. */
export function SendingSettings() {
  const { workspaceId, workspace, canManage, role } = useWorkspace()
  const queryClient = useQueryClient()
  const pacing = usePacing()
  const data = pacing.data
  const tz = workspace?.timezone || 'UTC'

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: DEFAULTS })

  // Sync server values into the form, but keep anything the user is editing (background refetches).
  useEffect(() => {
    if (data) reset(toValues(data), { keepDirtyValues: true })
  }, [data, reset])

  if (pacing.isPending) {
    return (
      <div className="space-y-6" aria-busy="true">
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    )
  }

  if (pacing.isError || !data) {
    return (
      <Alert variant="destructive">
        <AlertTriangle />
        <AlertTitle>Couldn’t load sending settings</AlertTitle>
        <AlertDescription className="flex flex-col items-start gap-2">
          {getErrorMessage(pacing.error)}
          <Button size="sm" variant="outline" onClick={() => void pacing.refetch()}>
            <RotateCcw /> Retry
          </Button>
        </AlertDescription>
      </Alert>
    )
  }

  const disabled = !canManage
  const sent = data.sent_today
  const cap = data.effective_cap
  const ratio = cap > 0 ? sent / cap : 0
  const percent = Math.min(100, Math.round(ratio * 100))
  const barTone = ratio >= 1 ? 'bg-destructive' : ratio >= 0.8 ? 'bg-warning' : 'bg-[#25D366]'

  const onSubmit = handleSubmit(async (v) => {
    try {
      const saved = await api.updatePacing(v)
      queryClient.setQueryData(qk.pacing(workspaceId), saved)
      reset(toValues(saved))
      toast.success('Sending settings saved')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save sending settings'))
    }
  })

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      {disabled ? (
        <Alert>
          <Lock />
          <AlertDescription>
            You’re an <span className="font-medium capitalize">{role}</span> in this workspace. Only owners and admins can change sending settings.
          </AlertDescription>
        </Alert>
      ) : null}

      <SettingsSection
        title="Today"
        description={`Resets at midnight (${tz}).`}
      >
        <div className="space-y-3">
          <p className="text-muted-foreground">
            <span className="font-numeric text-3xl font-semibold text-foreground sm:text-4xl">{formatNumber(sent)}</span>{' '}
            <span className="text-base">
              of <span className="font-numeric font-medium text-foreground">{formatNumber(cap)}</span> sent today
            </span>
          </p>
          <div
            role="progressbar"
            aria-label="Messages sent today"
            aria-valuemin={0}
            aria-valuemax={cap}
            aria-valuenow={Math.min(sent, cap)}
            className="h-3 w-full overflow-hidden rounded-full bg-muted"
          >
            <div className={cn('h-full rounded-full transition-[width] duration-500', barTone)} style={{ width: `${percent}%` }} />
          </div>
          <p className="text-sm text-muted-foreground">
            <span className="font-numeric font-medium text-foreground">{formatNumber(data.remaining_today)}</span> remaining today
            {data.remaining_today === 0 ? ' — the rest of your list continues tomorrow.' : '.'}
          </p>
        </div>
      </SettingsSection>

      <SettingsSection
        title="Daily limit"
        description="Nudge sends at most this many campaign messages per day, so a large list drips out over several days. Keep it at 50 for a new number."
      >
        <FieldGroup>
          <Field data-invalid={!!errors.daily_limit} className="max-w-xs">
            <FieldLabel htmlFor="daily-limit">Messages per day</FieldLabel>
            <Input
              id="daily-limit"
              type="number"
              inputMode="numeric"
              min={1}
              max={1000}
              step={1}
              disabled={disabled}
              aria-invalid={!!errors.daily_limit}
              className="font-numeric"
              {...register('daily_limit', { valueAsNumber: true })}
            />
            <FieldError errors={[errors.daily_limit]} />
          </Field>
        </FieldGroup>
      </SettingsSection>

      <SettingsSection
        title={
          <span className="flex items-center gap-2">
            <Flame className="size-4 text-highlight-foreground dark:text-highlight" aria-hidden />
            Warm up this number
          </span>
        }
        description="Caps sending at 20 a day for the first 7 days, 50 a day for the next 7, then your daily limit. Turn it on for a number that is new to bulk messaging."
        actions={
          <Controller
            control={control}
            name="warmup_enabled"
            render={({ field }) => (
              <Switch
                aria-label="Warm up this number"
                checked={field.value}
                onCheckedChange={field.onChange}
                disabled={disabled}
              />
            )}
          />
        }
      >
        {data.warmup_enabled && data.warmup_day ? (
          <p className="text-sm">
            <span className="font-medium">Day {formatNumber(data.warmup_day)} of warm-up</span>
            <span className="text-muted-foreground"> · today’s cap is </span>
            <span className="font-numeric font-medium">{formatNumber(data.effective_cap)}</span>
            <span className="text-muted-foreground"> messages</span>
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">Warm-up is off. Sending follows your daily limit.</p>
        )}
      </SettingsSection>

      <SettingsSection
        title={
          <span className="flex items-center gap-2">
            <Clock className="size-4 text-muted-foreground" aria-hidden />
            Frequency cap
          </span>
        }
      >
        <FieldGroup>
          <Field data-invalid={!!errors.frequency_cap_hours} className="max-w-xs">
            <FieldLabel htmlFor="frequency-cap">Hours between campaign messages</FieldLabel>
            <Input
              id="frequency-cap"
              type="number"
              inputMode="numeric"
              min={0}
              max={720}
              step={1}
              disabled={disabled}
              aria-invalid={!!errors.frequency_cap_hours}
              className="font-numeric"
              {...register('frequency_cap_hours', { valueAsNumber: true })}
            />
            <FieldDescription>
              A contact who got a campaign message within this window is skipped until it passes; they are not dropped. Set to 0 to turn it off.
            </FieldDescription>
            <FieldError errors={[errors.frequency_cap_hours]} />
          </Field>
        </FieldGroup>
      </SettingsSection>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
        {isDirty && !disabled ? <p className="text-sm text-muted-foreground sm:mr-auto">You have unsaved changes.</p> : null}
        <Button type="submit" disabled={disabled || !isDirty || isSubmitting} className="w-full sm:w-auto">
          <Save /> {isSubmitting ? 'Saving…' : 'Save changes'}
        </Button>
      </div>
    </form>
  )
}
