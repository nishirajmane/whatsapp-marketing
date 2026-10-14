import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { KeyRound, Link2Off } from 'lucide-react'
import { toast } from 'sonner'

import { AuthLayout } from '@/components/auth/AuthLayout'
import { PasswordInput, PasswordStrength } from '@/components/shared/PasswordInput'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { useAuth } from '@/hooks/useAuth'
import { authErrorMessage } from './authErrors'

const schema = z
  .object({
    password: z.string().min(8, 'Use at least 8 characters').max(72, 'Use at most 72 characters'),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: 'Passwords don’t match', path: ['confirm'] })
type Values = z.infer<typeof schema>

/** Reads `error_description` that Supabase appends to the redirect URL (hash or query). */
function readLinkError(): string | null {
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const query = new URLSearchParams(window.location.search)
  const desc = hash.get('error_description') ?? query.get('error_description')
  return desc ? desc.replace(/\+/g, ' ') : null
}

export default function ResetPasswordPage() {
  const { session, loading, updatePassword } = useAuth()
  const navigate = useNavigate()
  const linkError = useMemo(readLinkError, [])
  const [formError, setFormError] = useState<string | null>(null)
  // Give supabase-js a moment to exchange the token in the URL.
  const [waited, setWaited] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setWaited(true), 2500)
    return () => clearTimeout(t)
  }, [])

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { password: '', confirm: '' } })
  const password = useWatch({ control, name: 'password' })

  const onSubmit = handleSubmit(async ({ password }) => {
    setFormError(null)
    try {
      await updatePassword(password)
      toast.success('Password updated — you’re signed in.')
      navigate('/', { replace: true })
    } catch (err) {
      setFormError(authErrorMessage(err))
    }
  })

  const back = (
    <Link to="/login" className="font-medium text-primary-ink underline-offset-4 hover:underline">
      Back to sign in
    </Link>
  )

  if (!session && (loading || !waited) && !linkError) {
    return (
      <AuthLayout pageTitle="Reset password" title="Verifying your link…" description="Hang tight while we check your reset link.">
        <div className="space-y-3">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      </AuthLayout>
    )
  }

  if (!session) {
    return (
      <AuthLayout pageTitle="Link expired" title="This link has expired" description="Password reset links work once and expire after a short time." footer={back}>
        <div className="rounded-xl border bg-card p-5 text-center shadow-xs">
          <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-warning/12 text-warning">
            <Link2Off className="size-6" aria-hidden />
          </span>
          <p className="mt-4 text-sm text-muted-foreground">{linkError ?? 'We couldn’t verify your reset link.'} Request a fresh one below.</p>
          <Button asChild className="mt-5 w-full">
            <Link to="/forgot-password">Send a new link</Link>
          </Button>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout pageTitle="Choose a new password" title="Choose a new password" description={`For ${session.user.email ?? 'your account'}.`} footer={back}>
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup className="gap-4">
          {formError ? (
            <Alert variant="destructive" className="border-destructive/30 bg-destructive/5">
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          ) : null}
          <Field data-invalid={!!errors.password}>
            <FieldLabel htmlFor="password">New password</FieldLabel>
            <PasswordInput id="password" autoComplete="new-password" autoFocus aria-invalid={!!errors.password} {...register('password')} />
            <PasswordStrength password={password} />
            <FieldError errors={[errors.password]} />
          </Field>
          <Field data-invalid={!!errors.confirm}>
            <FieldLabel htmlFor="confirm">Confirm password</FieldLabel>
            <PasswordInput id="confirm" autoComplete="new-password" aria-invalid={!!errors.confirm} {...register('confirm')} />
            <FieldError errors={[errors.confirm]} />
          </Field>
          <Button type="submit" size="lg" className="mt-2 w-full" disabled={isSubmitting}>
            {isSubmitting ? <Spinner /> : <KeyRound />}
            Update password
          </Button>
        </FieldGroup>
      </form>
    </AuthLayout>
  )
}
