import { useRef, type KeyboardEvent } from 'react'
import { Controller, useFormContext, useWatch } from 'react-hook-form'
import { Bold, Braces, Code, Italic, Strikethrough } from 'lucide-react'

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/animate-ui/components/radix/tooltip'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Kbd } from '@/components/ui/kbd'
import { Textarea } from '@/components/ui/textarea'
import { extractPlaceholders } from '@/lib/templates'
import { cn } from '@/lib/utils'
import { LIMITS, type TemplateForm } from '../builder/model'

const FORMATS = [
  { label: 'Bold', icon: Bold, open: '*', close: '*', key: 'b' },
  { label: 'Italic', icon: Italic, open: '_', close: '_', key: 'i' },
  { label: 'Strikethrough', icon: Strikethrough, open: '~', close: '~', key: 's' },
  { label: 'Monospace', icon: Code, open: '```', close: '```', key: 'm' },
] as const

export function BodyEditor() {
  const {
    control,
    register,
    getValues,
    setValue,
    formState: { errors },
  } = useFormContext<TemplateForm>()
  const ref = useRef<HTMLTextAreaElement | null>(null)
  const body = useWatch({ control, name: 'body' }) ?? ''
  const vars = extractPlaceholders(body)
    .filter((n) => /^\d+$/.test(n))
    .sort((a, b) => Number(a) - Number(b))

  const replaceSelection = (build: (selected: string) => { text: string; selectFrom: number; selectTo: number }) => {
    const el = ref.current
    const value = getValues('body') ?? ''
    const start = el?.selectionStart ?? value.length
    const end = el?.selectionEnd ?? value.length
    const { text, selectFrom, selectTo } = build(value.slice(start, end))
    const next = value.slice(0, start) + text + value.slice(end)
    if (next.length > LIMITS.body) return
    setValue('body', next, { shouldDirty: true, shouldValidate: !!errors.body })
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(start + selectFrom, start + selectTo)
    })
  }

  const wrap = (open: string, close: string) =>
    replaceSelection((sel) => {
      const inner = sel || 'text'
      return { text: `${open}${inner}${close}`, selectFrom: open.length, selectTo: open.length + inner.length }
    })

  const addVariable = () => {
    const nums = extractPlaceholders(getValues('body'))
      .filter((n) => /^\d+$/.test(n))
      .map(Number)
    const n = (nums.length ? Math.max(...nums) : 0) + 1
    const token = `{{${n}}}`
    replaceSelection(() => ({ text: token, selectFrom: token.length, selectTo: token.length }))
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!(e.metaKey || e.ctrlKey)) return
    const f = FORMATS.find((x) => x.key === e.key.toLowerCase())
    if (f && (f.key !== 's' || e.shiftKey) && (f.key !== 'm' || e.shiftKey)) {
      e.preventDefault()
      wrap(f.open, f.close)
    }
  }

  const { ref: rhfRef, ...bodyField } = register('body')

  return (
    <div className="flex flex-col gap-5">
      <Field data-invalid={!!errors.body}>
        <div className="flex items-end justify-between gap-2">
          <FieldLabel htmlFor="tpl-body">Message body</FieldLabel>
          <span className={cn('font-numeric text-xs text-muted-foreground', body.length > LIMITS.body && 'text-destructive')}>
            {body.length}/{LIMITS.body}
          </span>
        </div>
        <div
          className={cn(
            'overflow-hidden rounded-lg border border-input bg-background shadow-xs transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/30',
            errors.body && 'border-destructive ring-3 ring-destructive/20',
          )}
        >
          <div className="flex flex-wrap items-center gap-0.5 border-b bg-muted/40 px-1.5 py-1" role="toolbar" aria-label="Formatting">
            {FORMATS.map((f) => (
              <Tooltip key={f.label}>
                <TooltipTrigger asChild>
                  <Button type="button" variant="ghost" size="icon-sm" onClick={() => wrap(f.open, f.close)} aria-label={f.label}>
                    <f.icon />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  {f.label}{' '}
                  <span className="ml-1 font-mono opacity-70">
                    {f.open}text{f.close}
                  </span>
                </TooltipContent>
              </Tooltip>
            ))}
            <span className="mx-1 h-5 w-px bg-border" aria-hidden />
            <Button type="button" variant="ghost" size="sm" onClick={addVariable} className="text-primary-ink hover:text-primary-ink">
              <Braces /> Add variable
            </Button>
            <span className="ml-auto hidden items-center gap-1 pr-1 text-[11px] text-muted-foreground sm:flex">
              <Kbd>Ctrl</Kbd>+<Kbd>B</Kbd> / <Kbd>I</Kbd>
            </span>
          </div>
          <Textarea
            id="tpl-body"
            {...bodyField}
            ref={(el) => {
              rhfRef(el)
              ref.current = el
            }}
            onKeyDown={onKeyDown}
            rows={6}
            maxLength={LIMITS.body}
            aria-invalid={!!errors.body}
            placeholder="Hi {{1}}, your order {{2}} is on its way! Track it any time from your account."
            className="min-h-36 resize-y rounded-none border-0 bg-transparent shadow-none focus-visible:ring-0 dark:bg-transparent"
          />
        </div>
        <FieldDescription>
          Supports WhatsApp formatting. Variables become personalised values (e.g. the contact’s name) when you send.
        </FieldDescription>
        <FieldError errors={[errors.body]} />
      </Field>

      {vars.length ? (
        <div className="rounded-lg border bg-muted/30 p-3 sm:p-4">
          <p className="text-sm font-medium">Sample values</p>
          <p className="mb-3 text-xs text-muted-foreground">Meta reviews your template with these examples. Use realistic values.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {vars.map((name) => {
              const err = errors.bodyExamples?.[name]
              return (
                <Field key={name} data-invalid={!!err}>
                  <FieldLabel htmlFor={`ex-${name}`} className="font-mono text-xs">
                    {`{{${name}}}`}
                  </FieldLabel>
                  <Controller
                    control={control}
                    name={`bodyExamples.${name}`}
                    render={({ field }) => (
                      <Input
                        id={`ex-${name}`}
                        value={field.value ?? ''}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        aria-invalid={!!err}
                        placeholder={name === '1' ? 'Priya' : 'Sample value'}
                        maxLength={200}
                      />
                    )}
                  />
                  <FieldError errors={[err]} />
                </Field>
              )
            })}
          </div>
        </div>
      ) : null}
    </div>
  )
}
