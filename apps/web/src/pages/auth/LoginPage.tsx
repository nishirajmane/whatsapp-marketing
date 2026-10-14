import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowRight } from 'lucide-react'
import { toast } from 'sonner'

import { AuthLayout } from '@/components/auth/AuthLayout'
import { PasswordInput } from '@/components/shared/PasswordInput'
import { safeNext } from '@/components/system/RouteGuards'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { useAuth } from '@/hooks/useAuth'
import { authErrorMessage } from './authErrors'

const schema = z.object({
  email: z.string().trim().min(1, 'Enter your email').email('Enter a valid email'),
  password: z.string().min(1, 'Enter your password'),
})
type Values = z.infer<typeof schema>

export default function LoginPage() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } })

  const onSubmit = handleSubmit(async ({ email, password }) => {
    setFormError(null)
    try {
      await signIn(email, password)
      toast.success('Welcome back!')
      navigate(safeNext(params.get('next')), { replace: true })
    } catch (err) {
      setFormError(authErrorMessage(err))
    }
  })

  return (
    <AuthLayout
      pageTitle="Sign in"
      title="Welcome back"
      description="Sign in to manage your WhatsApp campaigns and conversations."
      footer={
        <>
          New to Kynzora Reach?{' '}
          <Link to="/signup" className="font-medium text-primary underline-offset-4 hover:underline">
            Create an account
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
          <Field data-invalid={!!errors.email}>
            <FieldLabel htmlFor="email">Email</FieldLabel>
            <Input id="email" type="email" autoComplete="email" inputMode="email" placeholder="you@company.com" aria-invalid={!!errors.email} {...register('email')} />
            <FieldError errors={[errors.email]} />
          </Field>
          <Field data-invalid={!!errors.password}>
            <div className="flex items-center justify-between">
              <FieldLabel htmlFor="password">Password</FieldLabel>
              <Link to="/forgot-password" className="text-sm font-medium text-primary underline-offset-4 hover:underline">
                Forgot password?
              </Link>
            </div>
            <PasswordInput id="password" autoComplete="current-password" placeholder="••••••••" aria-invalid={!!errors.password} {...register('password')} />
            <FieldError errors={[errors.password]} />
          </Field>
          <Button type="submit" size="lg" className="mt-2 w-full" disabled={isSubmitting}>
            {isSubmitting ? <Spinner /> : null}
            Sign in
            {!isSubmitting ? <ArrowRight /> : null}
          </Button>
        </FieldGroup>
      </form>
    </AuthLayout>
  )
}
