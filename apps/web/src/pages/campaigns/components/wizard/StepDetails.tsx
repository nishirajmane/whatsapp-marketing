import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'

const schema = z.object({
  name: z.string().trim().min(1, 'Give your campaign a name').max(120, 'Name must be 120 characters or fewer'),
  description: z.string().max(500, 'Description must be 500 characters or fewer'),
})
type Values = z.infer<typeof schema>

export function StepDetails({
  name,
  description,
  onChange,
  attempted,
  onEnter,
}: {
  name: string
  description: string
  onChange: (v: Values) => void
  /** true after the user tried to continue — reveal all errors */
  attempted: number
  /** Enter in the form → continue */
  onEnter?: () => void
}) {
  const {
    register,
    watch,
    trigger,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { name, description }, mode: 'onTouched' })

  useEffect(() => {
    const sub = watch((v) => onChange({ name: v.name ?? '', description: v.description ?? '' }))
    return () => sub.unsubscribe()
  }, [watch, onChange])

  useEffect(() => {
    if (attempted) void trigger()
  }, [attempted, trigger])

  const desc = watch('description') ?? ''

  return (
    <div className="rounded-xl border bg-card p-5 shadow-xs sm:p-6">
      <div className="mb-5 space-y-0.5">
        <h2 className="text-base font-semibold tracking-tight">Campaign details</h2>
        <p className="text-sm text-muted-foreground">Only your team sees these — customers never do.</p>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          onEnter?.()
        }}
        noValidate
      >
        <FieldGroup>
          <Field data-invalid={!!errors.name}>
            <FieldLabel htmlFor="cmp-name">Campaign name</FieldLabel>
            <Input id="cmp-name" autoFocus maxLength={120} aria-invalid={!!errors.name} placeholder="Diwali offer — VIP customers" {...register('name')} />
            <FieldError errors={[errors.name]} />
          </Field>
          <Field data-invalid={!!errors.description}>
            <div className="flex items-end justify-between gap-2">
              <FieldLabel htmlFor="cmp-desc">Description</FieldLabel>
              <span className="font-numeric text-xs text-muted-foreground">{desc.length}/500</span>
            </div>
            <Textarea
              id="cmp-desc"
              rows={3}
              maxLength={500}
              aria-invalid={!!errors.description}
              placeholder="Goal, offer details or notes for teammates (optional)"
              {...register('description')}
            />
            <FieldDescription>Optional. Helps teammates understand the goal.</FieldDescription>
            <FieldError errors={[errors.description]} />
          </Field>
        </FieldGroup>
      </form>
    </div>
  )
}
