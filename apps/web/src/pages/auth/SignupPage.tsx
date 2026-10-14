import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowRight, MailCheck } from 'lucide-react'
import { toast } from 'sonner'

import { AuthLayout } from '@/components/auth/AuthLayout'
import { PasswordInput, PasswordStrength } from '@/components/shared/PasswordInput'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { useAuth } from '@/hooks/useAuth'
import { authErrorMessage } from './authErrors'

const schema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name').max(80),
  workspaceName: z.string().trim().min(2, 'Name your workspace').max(60),
  email: z.string().trim().min(1, 'Enter your email').email('Enter a valid email'),
  password: z.string().min(8, 'Use at least 8 characters').max(72, 'Use at most 72 characters'),
})
type Values = z.infer<typeof schema>

export default function SignupPage() {
  const { signUp } = useAuth()
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)
  const [sentTo, setSentTo] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { fullName: '', workspaceName: '', email: '', password: '' },
  })
  const password = useWatch({ control, name: 'password' })

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    try {
      const { needsConfirmation } = await signUp(values)
      if (needsConfirmation) {
        setSentTo(values.email)
      } else {
        toast.success('Your workspace is ready!')
        navigate('/', { replace: true })
      }
    } catch (err) {
      setFormError(authErrorMessage(err))
    }
  })

  if (sentTo) {
    return (
      <AuthLayout pageTitle="Check your email" title="Check your email" description="One last step to activate your account.">
        <div className="rounded-xl border bg-card p-5 text-center shadow-xs">
          <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-muted text-primary-ink">
            <MailCheck className="size-6" aria-hidden />
          </span>
          <p className="mt-4 text-sm text-muted-foreground">
            We sent a confirmation link to <span className="font-medium break-all text-foreground">{sentTo}</span>. Open it on this device to finish
            creating your workspace.
          </p>
          <Button asChild variant="outline" className="mt-5 w-full">
            <Link to="/login">Back to sign in</Link>
          </Button>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      pageTitle="Create account"
      title="Create your account"
      description="Start nudging customers on WhatsApp in minutes. Your workspace is set up automatically."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-primary-ink underline-offset-4 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup className="gap-4">
          {formError ? (
            <Alert variant="destructive" className="border-destructive/30 bg-destructive/5">
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={!!errors.fullName}>
              <FieldLabel htmlFor="fullName">Full name</FieldLabel>
              <Input id="fullName" autoComplete="name" placeholder="Priya Sharma" aria-invalid={!!errors.fullName} {...register('fullName')} />
              <FieldError errors={[errors.fullName]} />
            </Field>
            <Field data-invalid={!!errors.workspaceName}>
              <FieldLabel htmlFor="workspaceName">Workspace</FieldLabel>
              <Input id="workspaceName" autoComplete="organization" placeholder="Acme Retail" aria-invalid={!!errors.workspaceName} {...register('workspaceName')} />
              <FieldError errors={[errors.workspaceName]} />
            </Field>
          </div>
          <Field data-invalid={!!errors.email}>
            <FieldLabel htmlFor="email">Work email</FieldLabel>
            <Input id="email" type="email" autoComplete="email" inputMode="email" placeholder="you@company.com" aria-invalid={!!errors.email} {...register('email')} />
            <FieldError errors={[errors.email]} />
          </Field>
          <Field data-invalid={!!errors.password}>
            <FieldLabel htmlFor="password">Password</FieldLabel>
            <PasswordInput id="password" autoComplete="new-password" placeholder="At least 8 characters" aria-invalid={!!errors.password} {...register('password')} />
            <PasswordStrength password={password} />
            {errors.password ? <FieldError errors={[errors.password]} /> : <FieldDescription>Use 8+ characters with a mix of letters, numbers & symbols.</FieldDescription>}
          </Field>
          <Button type="submit" size="lg" className="mt-2 w-full" disabled={isSubmitting}>
            {isSubmitting ? <Spinner /> : null}
            Create account
            {!isSubmitting ? <ArrowRight /> : null}
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            By continuing you agree to send messages only to contacts who opted in, per WhatsApp Business policy.
          </p>
        </FieldGroup>
      </form>
    </AuthLayout>
  )
}
