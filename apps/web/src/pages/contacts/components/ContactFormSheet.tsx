import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import type { CountryCode } from 'libphonenumber-js'
import { Info, Plus, Save, Trash2 } from 'lucide-react'
import { toast } from 'sonner'

import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/animate-ui/components/radix/sheet'
import { TagMultiSelect } from '@/components/shared/TagPicker'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { useInvalidatePlan } from '@/hooks/usePlanUsage'
import { useWorkspaceId } from '@/hooks/useWorkspace'
import { getErrorMessage } from '@/lib/api'
import { toastPlanLimit } from '@/lib/plan'
import { addTagsToContacts, contactWriteError, OPT_IN_OPTIONS, removeTagsFromContacts } from '@/lib/contacts'
import { DEFAULT_COUNTRY, formatPhone, normalizePhone } from '@/lib/phone'
import { qk } from '@/lib/queryKeys'
import { supabase } from '@/lib/supabase'
import type { Contact, Json, OptInStatus } from '@/lib/types'
import { CountrySelect } from './CountrySelect'

const ATTR_KEY = /^[A-Za-z0-9_][A-Za-z0-9_ -]{0,39}$/

const schema = z
  .object({
    name: z.string().trim().max(120, 'Keep the name under 120 characters'),
    phone: z.string().trim().min(1, 'Phone number is required'),
    country: z.string(),
    email: z
      .string()
      .trim()
      .max(254)
      .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Enter a valid email address'),
    opt_in_status: z.enum(['opted_in', 'pending', 'opted_out']),
    tagIds: z.array(z.string()),
    notes: z.string().max(4000, 'Notes are limited to 4,000 characters'),
    attributes: z.array(z.object({ key: z.string().trim(), value: z.string() })),
  })
  .superRefine((v, ctx) => {
    const r = normalizePhone(v.phone, v.country as CountryCode)
    if (!r.ok) ctx.addIssue({ code: 'custom', path: ['phone'], message: r.error })
    const seen = new Set<string>()
    v.attributes.forEach((a, i) => {
      if (!a.key && !a.value.trim()) return
      if (!ATTR_KEY.test(a.key)) ctx.addIssue({ code: 'custom', path: ['attributes', i, 'key'], message: 'Letters, numbers, _ or - (max 40)' })
      else if (seen.has(a.key.toLowerCase())) ctx.addIssue({ code: 'custom', path: ['attributes', i, 'key'], message: 'Duplicate key' })
      seen.add(a.key.toLowerCase())
    })
  })
type Values = z.infer<typeof schema>

export type EditableContact = Contact & { tags: { tag_id: string }[] }

function toValues(c: EditableContact | null): Values {
  return {
    name: c?.name ?? '',
    phone: c ? `+${c.phone}` : '',
    country: DEFAULT_COUNTRY,
    email: c?.email ?? '',
    opt_in_status: c?.opt_in_status ?? 'pending',
    tagIds: c?.tags.map((t) => t.tag_id) ?? [],
    notes: c?.notes ?? '',
    attributes: Object.entries(c?.attributes ?? {}).map(([key, v]) => ({
      key,
      value: v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v),
    })),
  }
}

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** null = create */
  contact: EditableContact | null
  onSaved?: (id: string) => void
}

export function ContactFormSheet({ open, onOpenChange, contact, onSaved }: Props) {
  const ws = useWorkspaceId()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const invalidatePlan = useInvalidatePlan()
  const [side, setSide] = useState<'right' | 'bottom'>('right')
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: toValues(contact) })
  const attrs = useFieldArray({ control, name: 'attributes' })
  const [phone, country, optIn] = useWatch({ control, name: ['phone', 'country', 'opt_in_status'] })
  const preview = phone ? normalizePhone(phone, country as CountryCode) : null

  useEffect(() => {
    if (open) reset(toValues(contact))
  }, [open, contact, reset])

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639.98px)')
    const update = () => setSide(mq.matches ? 'bottom' : 'right')
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])

  const onSubmit = handleSubmit(async (v) => {
    const normalized = normalizePhone(v.phone, v.country as CountryCode)
    if (!normalized.ok) return
    const attributes: Record<string, Json> = {}
    for (const a of v.attributes) if (a.key) attributes[a.key] = a.value
    const now = new Date().toISOString()
    const statusChanged = v.opt_in_status !== contact?.opt_in_status
    const payload: Partial<Contact> = {
      name: v.name || null,
      phone: normalized.phone,
      email: v.email || null,
      notes: v.notes.trim() || null,
      attributes,
      opt_in_status: v.opt_in_status as OptInStatus,
      ...(statusChanged && v.opt_in_status === 'opted_in' ? { opted_in_at: now } : {}),
      ...(statusChanged && v.opt_in_status === 'opted_out' ? { opted_out_at: now } : {}),
    }
    try {
      let id = contact?.id
      if (contact) {
        const { error } = await supabase.from('contacts').update(payload).eq('workspace_id', ws).eq('id', contact.id)
        if (error) throw error
      } else {
        const { data, error } = await supabase
          .from('contacts')
          .insert({ ...payload, workspace_id: ws, phone: normalized.phone, source: 'manual' })
          .select('id')
          .single()
        if (error) throw error
        id = data.id
      }
      if (!id) return
      const before = new Set(contact?.tags.map((t) => t.tag_id) ?? [])
      const after = new Set(v.tagIds)
      await addTagsToContacts(ws, [id], [...after].filter((t) => !before.has(t)))
      await removeTagsFromContacts(ws, [id], [...before].filter((t) => !after.has(t)))

      void queryClient.invalidateQueries({ queryKey: qk.contacts(ws) })
      void queryClient.invalidateQueries({ queryKey: qk.contact(ws, id) })
      void queryClient.invalidateQueries({ queryKey: qk.conversations(ws) })
      invalidatePlan()
      toast.success(contact ? 'Contact updated' : 'Contact added')
      onSaved?.(id)
      onOpenChange(false)
    } catch (err) {
      if (toastPlanLimit(err, navigate)) return
      const friendly = contactWriteError(err)
      if (friendly?.includes('already exists')) setError('phone', { message: friendly })
      toast.error(friendly ?? getErrorMessage(err, 'Could not save the contact'))
    }
  })

  return (
    <Sheet open={open} onOpenChange={(o) => !isSubmitting && onOpenChange(o)}>
      <SheetContent
        side={side}
        className={side === 'bottom' ? 'h-[92dvh] gap-0 rounded-t-2xl p-0' : 'w-full gap-0 p-0 sm:w-[480px] sm:max-w-[calc(100vw-2rem)]'}
      >
        <SheetHeader className="border-b px-5 py-4">
          <SheetTitle>{contact ? 'Edit contact' : 'Add contact'}</SheetTitle>
          <SheetDescription>{contact ? 'Update details, tags and consent.' : 'Add someone you can message on WhatsApp.'}</SheetDescription>
        </SheetHeader>

        <form id="contact-form" onSubmit={onSubmit} noValidate className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
          <FieldGroup className="gap-5">
            <Field data-invalid={!!errors.name}>
              <FieldLabel htmlFor="c-name">Name</FieldLabel>
              <Input id="c-name" autoComplete="off" placeholder="Priya Sharma" aria-invalid={!!errors.name} {...register('name')} />
              <FieldError errors={[errors.name]} />
            </Field>

            <Field data-invalid={!!errors.phone}>
              <FieldLabel htmlFor="c-phone">WhatsApp number</FieldLabel>
              <div className="grid grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)] gap-2">
                <Controller
                  control={control}
                  name="country"
                  render={({ field }) => <CountrySelect value={field.value as CountryCode} onChange={field.onChange} />}
                />
                <Input
                  id="c-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="off"
                  placeholder="+91 98765 43210"
                  aria-invalid={!!errors.phone}
                  className="font-numeric"
                  {...register('phone')}
                />
              </div>
              {errors.phone ? (
                <FieldError errors={[errors.phone]} />
              ) : (
                <FieldDescription>
                  {preview?.ok ? (
                    <>
                      Saved as <span className="font-numeric font-medium text-foreground">{formatPhone(preview.phone)}</span>
                    </>
                  ) : (
                    'Include the country code, or pick the country for local numbers.'
                  )}
                </FieldDescription>
              )}
            </Field>

            <Field data-invalid={!!errors.email}>
              <FieldLabel htmlFor="c-email">Email</FieldLabel>
              <Input id="c-email" type="email" autoComplete="off" placeholder="priya@example.com" aria-invalid={!!errors.email} {...register('email')} />
              <FieldError errors={[errors.email]} />
            </Field>

            <Field>
              <FieldLabel htmlFor="c-optin">Opt-in status</FieldLabel>
              <Controller
                control={control}
                name="opt_in_status"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="c-optin" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {OPT_IN_OPTIONS.map((o) => (
                        <SelectItem key={o.value} value={o.value}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {optIn === 'opted_in' ? (
                <p className="flex gap-2 rounded-lg border border-info/25 bg-info/6 px-3 py-2 text-xs text-muted-foreground">
                  <Info className="mt-0.5 size-3.5 shrink-0 text-info" aria-hidden />
                  Only mark a contact as opted in if they agreed to receive WhatsApp messages from your business (WhatsApp Business Policy). Keep a record of how consent was collected.
                </p>
              ) : (
                <FieldDescription>{OPT_IN_OPTIONS.find((o) => o.value === optIn)?.description}</FieldDescription>
              )}
            </Field>

            <Field>
              <FieldLabel>Tags</FieldLabel>
              <Controller control={control} name="tagIds" render={({ field }) => <TagMultiSelect value={field.value} onChange={field.onChange} />} />
            </Field>

            <Field data-invalid={!!errors.notes}>
              <FieldLabel htmlFor="c-notes">Notes</FieldLabel>
              <Textarea id="c-notes" rows={3} placeholder="Private notes for your team" className="min-h-20 resize-y" {...register('notes')} />
              <FieldError errors={[errors.notes]} />
            </Field>

            <Field>
              <div className="flex items-center justify-between gap-2">
                <FieldLabel>Custom attributes</FieldLabel>
                <Button type="button" variant="ghost" size="xs" onClick={() => attrs.append({ key: '', value: '' })}>
                  <Plus /> Add
                </Button>
              </div>
              {attrs.fields.length ? (
                <div className="space-y-2">
                  {attrs.fields.map((f, i) => (
                    <div key={f.id} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] items-start gap-2">
                      <div>
                        <Input
                          placeholder="key, e.g. city"
                          aria-label={`Attribute ${i + 1} key`}
                          aria-invalid={!!errors.attributes?.[i]?.key}
                          className="font-mono text-sm"
                          {...register(`attributes.${i}.key`)}
                        />
                        <FieldError errors={[errors.attributes?.[i]?.key]} className="mt-1 text-xs" />
                      </div>
                      <Input placeholder="value" aria-label={`Attribute ${i + 1} value`} {...register(`attributes.${i}.value`)} />
                      <Button type="button" variant="ghost" size="icon" onClick={() => attrs.remove(i)} aria-label={`Remove attribute ${i + 1}`}>
                        <Trash2 />
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <FieldDescription>Store extra data (city, plan, order id…) to personalise templates.</FieldDescription>
              )}
            </Field>
          </FieldGroup>
        </form>

        <SheetFooter className="flex-row justify-end gap-2 border-t px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form="contact-form" disabled={isSubmitting || (!!contact && !isDirty)}>
            {isSubmitting ? <Spinner /> : <Save />}
            {contact ? 'Save changes' : 'Add contact'}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
