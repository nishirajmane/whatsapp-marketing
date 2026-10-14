import { useState } from 'react'
import { Link } from 'react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowLeft, MailCheck } from 'lucide-react'

import { AuthLayout } from '@/components/auth/AuthLayout'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { useAuth } from '@/hooks/useAuth'
import { authErrorMessage } from './authErrors'

const schema = z.object({ email: z.string().trim().min(1, 'Enter your email').email('Enter a valid email') })
type Values = z.infer<typeof schema>

export default function ForgotPasswordPage() {
  const { resetPassword } = useAuth()
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: '' } })

  const onSubmit = handleSubmit(async ({ email }) => {
    setFormError(null)
    try {
      await resetPassword(email)
      setSentTo(email)
    } catch (err) {
      setFormError(authErrorMessage(err))
    }
  })

  const back = (
    <Link to="/login" className="inline-flex items-center gap-1 font-medium text-primary-ink underline-offset-4 hover:underline">
      <ArrowLeft className="size-3.5" /> Back to sign in
    </Link>
  )

  if (sentTo) {
    return (
      <AuthLayout pageTitle="Check your email" title="Check your email" description="Follow the link to choose a new password." footer={back}>
        <div className="rounded-xl border bg-card p-5 text-center shadow-xs">
          <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-muted text-primary-ink">
            <MailCheck className="size-6" aria-hidden />
          </span>
          <p className="mt-4 text-sm text-muted-foreground">
            If an account exists for <span className="font-medium break-all text-foreground">{sentTo}</span>, you’ll receive a password reset link in a
            minute. Check your spam folder too.
          </p>
          <Button variant="outline" className="mt-5 w-full" onClick={() => setSentTo(null)}>
            Use a different email
          </Button>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout pageTitle="Reset password" title="Forgot your password?" description="Enter your email and we’ll send you a secure reset link." footer={back}>
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup className="gap-4">
          {formError ? (
            <Alert variant="destructive" className="border-destructive/30 bg-destructive/5">
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          ) : null}
          <Field data-invalid={!!errors.email}>
            <FieldLabel htmlFor="email">Email</FieldLabel>
            <Input id="email" type="email" autoComplete="email" inputMode="email" placeholder="you@company.com" aria-invalid={!!errors.email} {...register('email')} />
            <FieldError errors={[errors.email]} />
          </Field>
          <Button type="submit" size="lg" className="mt-2 w-full" disabled={isSubmitting}>
            {isSubmitting ? <Spinner /> : null}
            Send reset link
          </Button>
        </FieldGroup>
      </form>
    </AuthLayout>
  )
}
