import { useNavigate } from 'react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { FlaskConical, Send } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { useInvalidatePlan } from '@/hooks/usePlanUsage'
import { api } from '@/lib/api'
import { toastPlanLimit } from '@/lib/plan'
import { formatPhone, normalizePhone } from '@/lib/phone'
import { campaignErrorMessage } from '../../campaignUtils'

const schema = z.object({
  phone: z
    .string()
    .trim()
    .min(1, 'Enter a WhatsApp number')
    .refine((v) => normalizePhone(v).ok, 'Enter a valid number with country code, e.g. +91 98765 43210'),
})

export function TestSendCard({ ensureSaved, disabledReason }: { ensureSaved: () => Promise<string | null>; disabledReason?: string | null }) {
  const navigate = useNavigate()
  const invalidatePlan = useInvalidatePlan()
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { phone: '' } })

  const onSubmit = handleSubmit(async ({ phone }) => {
    const normalized = normalizePhone(phone)
    if (!normalized.ok) return
    try {
      const id = await ensureSaved()
      if (!id) throw new Error('Save the draft before sending a test.')
      await api.campaigns.test(id, normalized.phone)
      invalidatePlan()
      toast.success(`Test sent to ${formatPhone(normalized.phone)}`, { description: 'It should arrive on WhatsApp within a few seconds.' })
    } catch (err) {
      if (toastPlanLimit(err, navigate)) return
      const m = campaignErrorMessage(err)
      toast.error(m.title, { description: m.description })
    }
  })

  return (
    <section className="rounded-xl border bg-card p-5 shadow-xs">
      <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold">
        <FlaskConical className="size-4 text-primary-ink" aria-hidden /> Send a test
      </h3>
      <p className="mb-3 text-xs text-muted-foreground">Preview the real message on your own phone. Tests don’t count toward campaign stats.</p>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-2">
        <Field data-invalid={!!errors.phone}>
          <FieldLabel htmlFor="test-phone" className="sr-only">
            Test phone number
          </FieldLabel>
          <div className="flex gap-2">
            <Input
              id="test-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="+91 98765 43210"
              className="font-numeric"
              aria-invalid={!!errors.phone}
              disabled={!!disabledReason}
              {...register('phone')}
            />
            <Button type="submit" variant="outline" disabled={isSubmitting || !!disabledReason} className="shrink-0">
              {isSubmitting ? <Spinner /> : <Send />}
              Send
            </Button>
          </div>
          {disabledReason ? <FieldDescription>{disabledReason}</FieldDescription> : null}
          <FieldError errors={[errors.phone]} />
        </Field>
      </form>
    </section>
  )
}
