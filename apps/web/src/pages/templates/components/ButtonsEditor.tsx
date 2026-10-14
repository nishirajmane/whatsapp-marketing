import { AnimatePresence, motion } from 'motion/react'
import { Controller, useFieldArray, useFormContext, useWatch } from 'react-hook-form'
import { Copy, ExternalLink, Phone, Plus, Reply, Trash2 } from 'lucide-react'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/animate-ui/components/radix/dropdown-menu'
import { Switch } from '@/components/animate-ui/components/radix/switch'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { insertIndexFor, LIMITS, newButton, type ButtonKind, type TemplateForm } from '../builder/model'

const KINDS: { type: ButtonKind; label: string; description: string; icon: typeof Reply; max: number }[] = [
  { type: 'QUICK_REPLY', label: 'Quick reply', description: 'Customer taps to reply with the text', icon: Reply, max: LIMITS.buttons },
  { type: 'URL', label: 'Visit website', description: 'Opens a link (max 2)', icon: ExternalLink, max: LIMITS.urlButtons },
  { type: 'PHONE_NUMBER', label: 'Call phone number', description: 'Starts a phone call (max 1)', icon: Phone, max: LIMITS.phoneButtons },
  { type: 'COPY_CODE', label: 'Copy offer code', description: 'Copies a coupon code (max 1)', icon: Copy, max: 1 },
]
const KIND = Object.fromEntries(KINDS.map((k) => [k.type, k])) as Record<ButtonKind, (typeof KINDS)[number]>

export function ButtonsEditor() {
  const {
    control,
    register,
    formState: { errors },
  } = useFormContext<TemplateForm>()
  const { fields, insert, remove } = useFieldArray({ control, name: 'buttons', keyName: 'key' })
  const buttons = useWatch({ control, name: 'buttons' }) ?? []
  const count = (t: ButtonKind) => buttons.filter((b) => b.type === t).length
  const full = buttons.length >= LIMITS.buttons
  const rootError = errors.buttons?.root ?? (errors.buttons && 'message' in errors.buttons ? errors.buttons : undefined)

  return (
    <div className="flex flex-col gap-3">
      <AnimatePresence initial={false}>
        {fields.map((f, i) => {
          const b = buttons[i] ?? f
          const kind = KIND[b.type]
          const e = errors.buttons?.[i]
          return (
            <motion.div
              key={f.key}
              layout
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.18 }}
              className="rounded-lg border bg-background/60 p-3"
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-sm font-medium">
                  <span className="flex size-7 items-center justify-center rounded-md bg-primary/10 text-primary">
                    <kind.icon className="size-3.5" aria-hidden />
                  </span>
                  {kind.label}
                </span>
                <Button type="button" variant="ghost" size="icon-sm" onClick={() => remove(i)} aria-label={`Remove ${kind.label} button`}>
                  <Trash2 />
                </Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {b.type !== 'COPY_CODE' ? (
                  <Field data-invalid={!!e?.text}>
                    <FieldLabel htmlFor={`btn-${f.key}-text`}>Button text</FieldLabel>
                    <Input
                      id={`btn-${f.key}-text`}
                      maxLength={LIMITS.buttonText}
                      aria-invalid={!!e?.text}
                      placeholder={b.type === 'QUICK_REPLY' ? 'Yes, I’m interested' : undefined}
                      {...register(`buttons.${i}.text`)}
                    />
                    <FieldError errors={[e?.text]} />
                  </Field>
                ) : null}

                {b.type === 'URL' ? (
                  <>
                    <Field data-invalid={!!e?.url}>
                      <FieldLabel htmlFor={`btn-${f.key}-url`}>Website URL</FieldLabel>
                      <Input
                        id={`btn-${f.key}-url`}
                        type="url"
                        inputMode="url"
                        aria-invalid={!!e?.url}
                        placeholder="https://example.com/offers/"
                        {...register(`buttons.${i}.url`)}
                      />
                      <FieldError errors={[e?.url]} />
                    </Field>
                    <div className="flex flex-col gap-3 sm:col-span-2">
                      <Controller
                        control={control}
                        name={`buttons.${i}.urlDynamic`}
                        render={({ field }) => (
                          <label className="flex cursor-pointer items-start gap-3 rounded-md">
                            <Switch checked={field.value} onCheckedChange={field.onChange} aria-label="Dynamic URL suffix" className="mt-0.5" />
                            <span className="text-sm">
                              <span className="font-medium">Dynamic URL</span>
                              <span className="block text-xs text-muted-foreground">
                                Appends a per-send value: <code className="font-mono">{(b.url || 'https://example.com/').trim()}{'{{1}}'}</code>
                              </span>
                            </span>
                          </label>
                        )}
                      />
                      {b.urlDynamic ? (
                        <Field data-invalid={!!e?.urlExample}>
                          <FieldLabel htmlFor={`btn-${f.key}-urlex`}>Sample suffix</FieldLabel>
                          <Input id={`btn-${f.key}-urlex`} aria-invalid={!!e?.urlExample} placeholder="summer-sale" {...register(`buttons.${i}.urlExample`)} />
                          <FieldDescription>You’ll set the real value per campaign.</FieldDescription>
                          <FieldError errors={[e?.urlExample]} />
                        </Field>
                      ) : null}
                    </div>
                  </>
                ) : null}

                {b.type === 'PHONE_NUMBER' ? (
                  <Field data-invalid={!!e?.phone}>
                    <FieldLabel htmlFor={`btn-${f.key}-phone`}>Phone number</FieldLabel>
                    <Input
                      id={`btn-${f.key}-phone`}
                      type="tel"
                      inputMode="tel"
                      className="font-numeric"
                      aria-invalid={!!e?.phone}
                      placeholder="+91 98765 43210"
                      {...register(`buttons.${i}.phone`)}
                    />
                    <FieldError errors={[e?.phone]} />
                  </Field>
                ) : null}

                {b.type === 'COPY_CODE' ? (
                  <Field data-invalid={!!e?.code} className="sm:col-span-2">
                    <FieldLabel htmlFor={`btn-${f.key}-code`}>Sample offer code</FieldLabel>
                    <Input
                      id={`btn-${f.key}-code`}
                      className="font-mono uppercase"
                      maxLength={LIMITS.copyCode}
                      aria-invalid={!!e?.code}
                      placeholder="SUMMER25"
                      {...register(`buttons.${i}.code`)}
                    />
                    <FieldDescription>The button label is fixed by WhatsApp (“Copy offer code”). Set the real code per campaign.</FieldDescription>
                    <FieldError errors={[e?.code]} />
                  </Field>
                ) : null}
              </div>
            </motion.div>
          )
        })}
      </AnimatePresence>

      {rootError?.message ? <p className="text-sm text-destructive">{rootError.message}</p> : null}

      <div className="flex flex-wrap items-center gap-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline" disabled={full}>
              <Plus /> Add button
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            <DropdownMenuLabel>Button type</DropdownMenuLabel>
            {KINDS.map((k) => (
              <DropdownMenuItem
                key={k.type}
                disabled={count(k.type) >= k.max}
                onSelect={() => insert(insertIndexFor(buttons, k.type), newButton(k.type))}
                className="items-start"
              >
                <k.icon className="mt-0.5" />
                <span className="flex flex-col">
                  <span>{k.label}</span>
                  <span className="text-xs text-muted-foreground">{k.description}</span>
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <p className={cn('text-xs text-muted-foreground', full && 'text-warning')}>
          {buttons.length}/{LIMITS.buttons} · quick replies are kept together, as Meta requires.
        </p>
      </div>
    </div>
  )
}
