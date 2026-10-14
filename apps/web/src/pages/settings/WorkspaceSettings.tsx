import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Lock, MessageSquareOff, MessageSquareReply, Save } from 'lucide-react'
import { toast } from 'sonner'

import { ChipInput } from '@/components/shared/ChipInput'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/hooks/useAuth'
import { useWorkspace } from '@/hooks/useWorkspace'
import { getErrorMessage } from '@/lib/api'
import { TIMEZONES } from '@/lib/constants'
import { qk } from '@/lib/queryKeys'
import { supabase } from '@/lib/supabase'
import type { Workspace } from '@/lib/types'
import { SettingsSection } from './SettingsSection'

const keyword = (s: string) => s.trim().replace(/\s+/g, ' ').toUpperCase().slice(0, 40)

const schema = z
  .object({
    name: z.string().trim().min(2, 'Workspace name is too short').max(60),
    timezone: z.string().min(1),
    opt_out_keywords: z.array(z.string()).min(1, 'Keep at least one opt-out keyword (e.g. STOP) — required by WhatsApp policy').max(30),
    opt_in_keywords: z.array(z.string()).max(30),
    opt_out_reply: z.string().trim().max(1024),
    opt_in_reply: z.string().trim().max(1024),
  })
  .superRefine((v, ctx) => {
    const out = new Set(v.opt_out_keywords.map((k) => k.toUpperCase()))
    const clash = v.opt_in_keywords.filter((k) => out.has(k.toUpperCase()))
    if (clash.length) {
      ctx.addIssue({ code: 'custom', path: ['opt_in_keywords'], message: `Also used as opt-out: ${clash.join(', ')}` })
    }
  })
type Values = z.infer<typeof schema>

function toValues(ws: Workspace): Values {
  return {
    name: ws.name,
    timezone: ws.timezone,
    opt_out_keywords: ws.opt_out_keywords ?? [],
    opt_in_keywords: ws.opt_in_keywords ?? [],
    opt_out_reply: ws.opt_out_reply ?? '',
    opt_in_reply: ws.opt_in_reply ?? '',
  }
}

export function WorkspaceSettings() {
  const { workspace, canManage, role } = useWorkspace()
  const { user } = useAuth()
  const queryClient = useQueryClient()

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: workspace ? toValues(workspace) : undefined })

  useEffect(() => {
    if (workspace) reset(toValues(workspace))
  }, [workspace, reset])

  if (!workspace) return null
  const disabled = !canManage

  const onSubmit = handleSubmit(async (v) => {
    try {
      const { data, error } = await supabase
        .from('workspaces')
        .update({
          name: v.name,
          timezone: v.timezone,
          opt_out_keywords: v.opt_out_keywords,
          opt_in_keywords: v.opt_in_keywords,
          opt_out_reply: v.opt_out_reply || null,
          opt_in_reply: v.opt_in_reply || null,
        })
        .eq('id', workspace.id)
        .select('*')
        .single()
      if (error) throw error
      queryClient.setQueryData(qk.membership(user?.id), (prev: { role: string; workspace: Workspace } | null | undefined) =>
        prev ? { ...prev, workspace: data } : prev,
      )
      reset(toValues(data))
      toast.success('Workspace settings saved')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save workspace settings'))
    }
  })

  const tzKnown = TIMEZONES.some((t) => t.value === workspace.timezone)

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      {disabled ? (
        <Alert>
          <Lock />
          <AlertDescription>
            You’re an <span className="font-medium capitalize">{role}</span> in this workspace. Only owners and admins can change these settings.
          </AlertDescription>
        </Alert>
      ) : null}

      <SettingsSection title="General" description="Shown to your team. Scheduling and reports use this timezone.">
        <FieldGroup className="gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={!!errors.name}>
              <FieldLabel htmlFor="ws-name">Workspace name</FieldLabel>
              <Input id="ws-name" disabled={disabled} aria-invalid={!!errors.name} {...register('name')} />
              <FieldError errors={[errors.name]} />
            </Field>
            <Field>
              <FieldLabel htmlFor="ws-tz">Timezone</FieldLabel>
              <Controller
                control={control}
                name="timezone"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange} disabled={disabled}>
                    <SelectTrigger id="ws-tz" className="w-full">
                      <SelectValue placeholder="Select timezone" />
                    </SelectTrigger>
                    <SelectContent className="max-h-72">
                      {!tzKnown ? <SelectItem value={workspace.timezone}>{workspace.timezone}</SelectItem> : null}
                      {TIMEZONES.map((tz) => (
                        <SelectItem key={tz.value} value={tz.value}>
                          {tz.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>
          </div>
        </FieldGroup>
      </SettingsSection>

      <SettingsSection
        title="Opt-out & opt-in"
        description="When a contact sends one of these keywords, their subscription changes automatically and the auto-reply is sent. Matching is case-insensitive on the whole message."
      >
        <div className="grid gap-6 lg:grid-cols-2">
          <FieldGroup className="gap-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <span className="flex size-7 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
                <MessageSquareOff className="size-4" aria-hidden />
              </span>
              Unsubscribe
            </div>
            <Field data-invalid={!!errors.opt_out_keywords}>
              <FieldLabel htmlFor="optout-kw">Opt-out keywords</FieldLabel>
              <Controller
                control={control}
                name="opt_out_keywords"
                render={({ field }) => (
                  <ChipInput id="optout-kw" value={field.value} onChange={field.onChange} transform={keyword} disabled={disabled} aria-invalid={!!errors.opt_out_keywords} placeholder="STOP, UNSUBSCRIBE…" />
                )}
              />
              {errors.opt_out_keywords ? <FieldError errors={[errors.opt_out_keywords]} /> : <FieldDescription>Press Enter or comma to add.</FieldDescription>}
            </Field>
            <Field data-invalid={!!errors.opt_out_reply}>
              <FieldLabel htmlFor="optout-reply">Opt-out auto-reply</FieldLabel>
              <Textarea id="optout-reply" rows={3} disabled={disabled} className="min-h-24 resize-y" {...register('opt_out_reply')} />
              <FieldError errors={[errors.opt_out_reply]} />
            </Field>
          </FieldGroup>

          <FieldGroup className="gap-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <span className="flex size-7 items-center justify-center rounded-lg bg-success/12 text-success">
                <MessageSquareReply className="size-4" aria-hidden />
              </span>
              Re-subscribe
            </div>
            <Field data-invalid={!!errors.opt_in_keywords}>
              <FieldLabel htmlFor="optin-kw">Opt-in keywords</FieldLabel>
              <Controller
                control={control}
                name="opt_in_keywords"
                render={({ field }) => (
                  <ChipInput id="optin-kw" value={field.value} onChange={field.onChange} transform={keyword} disabled={disabled} aria-invalid={!!errors.opt_in_keywords} placeholder="START, SUBSCRIBE…" />
                )}
              />
              {errors.opt_in_keywords ? <FieldError errors={[errors.opt_in_keywords]} /> : <FieldDescription>Contacts who send these are opted back in.</FieldDescription>}
            </Field>
            <Field data-invalid={!!errors.opt_in_reply}>
              <FieldLabel htmlFor="optin-reply">Opt-in auto-reply</FieldLabel>
              <Textarea id="optin-reply" rows={3} disabled={disabled} className="min-h-24 resize-y" {...register('opt_in_reply')} />
              <FieldError errors={[errors.opt_in_reply]} />
            </Field>
          </FieldGroup>
        </div>
      </SettingsSection>

      {!disabled ? (
        <div className="sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] z-10 flex items-center justify-end gap-2 rounded-xl border bg-background/90 p-3 shadow-lg backdrop-blur md:bottom-4">
          <p className="mr-auto hidden text-sm text-muted-foreground sm:block">{isDirty ? 'You have unsaved changes.' : 'All changes saved.'}</p>
          <Button type="button" variant="ghost" disabled={!isDirty || isSubmitting} onClick={() => reset(toValues(workspace))}>
            Discard
          </Button>
          <Button type="submit" disabled={!isDirty || isSubmitting}>
            {isSubmitting ? <Spinner /> : <Save />}
            Save changes
          </Button>
        </div>
      ) : null}
    </form>
  )
}
