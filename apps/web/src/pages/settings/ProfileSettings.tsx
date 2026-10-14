import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { KeyRound, Mail, Save } from 'lucide-react'
import { toast } from 'sonner'

import { ContactAvatar } from '@/components/shared/ContactAvatar'
import { PasswordInput, PasswordStrength } from '@/components/shared/PasswordInput'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { useAuth } from '@/hooks/useAuth'
import { useProfile } from '@/hooks/useProfile'
import { useWorkspace } from '@/hooks/useWorkspace'
import { getErrorMessage } from '@/lib/api'
import { formatDate } from '@/lib/format'
import { qk } from '@/lib/queryKeys'
import { supabase } from '@/lib/supabase'
import { authErrorMessage } from '@/pages/auth/authErrors'
import { SettingsSection } from './SettingsSection'

const profileSchema = z.object({ full_name: z.string().trim().min(2, 'Enter your name').max(80) })
type ProfileValues = z.infer<typeof profileSchema>

const passwordSchema = z
  .object({
    password: z.string().min(8, 'Use at least 8 characters').max(72),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: 'Passwords don’t match', path: ['confirm'] })
type PasswordValues = z.infer<typeof passwordSchema>

function ProfileForm() {
  const { user } = useAuth()
  const { workspace, role } = useWorkspace()
  const { data: profile, isLoading } = useProfile()
  const queryClient = useQueryClient()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<ProfileValues>({ resolver: zodResolver(profileSchema), defaultValues: { full_name: '' } })

  useEffect(() => {
    if (profile) reset({ full_name: profile.full_name ?? '' })
  }, [profile, reset])

  const onSubmit = handleSubmit(async (v) => {
    try {
      const { error } = await supabase.from('profiles').update({ full_name: v.full_name }).eq('id', user!.id)
      if (error) throw error
      // Keep auth metadata in sync for places that read user_metadata.
      void supabase.auth.updateUser({ data: { full_name: v.full_name } })
      await queryClient.invalidateQueries({ queryKey: qk.profile(user?.id) })
      reset(v)
      toast.success('Profile updated')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update profile'))
    }
  })

  const name = profile?.full_name || user?.email || ''

  return (
    <SettingsSection
      title="Profile"
      description="How you appear to teammates in this workspace."
      footer={
        <Button type="submit" form="profile-form" disabled={!isDirty || isSubmitting}>
          {isSubmitting ? <Spinner /> : <Save />} Save profile
        </Button>
      }
    >
      <div className="flex flex-col gap-6 sm:flex-row">
        <div className="flex items-center gap-3 sm:w-48 sm:flex-col sm:items-start">
          <ContactAvatar name={name} seed={user?.id} size="xl" className="rounded-2xl" />
          <div className="min-w-0 text-sm">
            <p className="truncate font-medium">{workspace?.name}</p>
            <p className="text-muted-foreground capitalize">{role}</p>
            {user?.created_at ? <p className="text-xs text-muted-foreground">Member since {formatDate(user.created_at)}</p> : null}
          </div>
        </div>
        <form id="profile-form" onSubmit={onSubmit} noValidate className="min-w-0 flex-1">
          <FieldGroup className="gap-4">
            <Field data-invalid={!!errors.full_name}>
              <FieldLabel htmlFor="full_name">Full name</FieldLabel>
              {isLoading ? <Skeleton className="h-11 w-full md:h-9" /> : <Input id="full_name" autoComplete="name" aria-invalid={!!errors.full_name} {...register('full_name')} />}
              <FieldError errors={[errors.full_name]} />
            </Field>
            <Field>
              <FieldLabel htmlFor="email">Email</FieldLabel>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input id="email" value={user?.email ?? ''} readOnly disabled className="pl-9" />
              </div>
              <FieldDescription>Your sign-in email can’t be changed here.</FieldDescription>
            </Field>
          </FieldGroup>
        </form>
      </div>
    </SettingsSection>
  )
}

function PasswordForm() {
  const { updatePassword } = useAuth()
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm<PasswordValues>({ resolver: zodResolver(passwordSchema), defaultValues: { password: '', confirm: '' } })
  const password = useWatch({ control, name: 'password' })

  const onSubmit = handleSubmit(async (v) => {
    try {
      await updatePassword(v.password)
      reset()
      toast.success('Password changed')
    } catch (err) {
      toast.error(authErrorMessage(err))
    }
  })

  return (
    <SettingsSection
      title="Password"
      description="Use a long, unique password. You’ll stay signed in on this device."
      footer={
        <Button type="submit" form="password-form" variant="outline" disabled={isSubmitting}>
          {isSubmitting ? <Spinner /> : <KeyRound />} Change password
        </Button>
      }
    >
      <form id="password-form" onSubmit={onSubmit} noValidate>
        <FieldGroup className="gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={!!errors.password}>
              <FieldLabel htmlFor="new-password">New password</FieldLabel>
              <PasswordInput id="new-password" autoComplete="new-password" aria-invalid={!!errors.password} {...register('password')} />
              <PasswordStrength password={password} />
              <FieldError errors={[errors.password]} />
            </Field>
            <Field data-invalid={!!errors.confirm}>
              <FieldLabel htmlFor="confirm-password">Confirm new password</FieldLabel>
              <PasswordInput id="confirm-password" autoComplete="new-password" aria-invalid={!!errors.confirm} {...register('confirm')} />
              <FieldError errors={[errors.confirm]} />
            </Field>
          </div>
        </FieldGroup>
      </form>
    </SettingsSection>
  )
}

export function ProfileSettings() {
  return (
    <div className="space-y-6">
      <ProfileForm />
      <PasswordForm />
    </div>
  )
}
