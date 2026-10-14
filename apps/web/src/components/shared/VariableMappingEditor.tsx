import { useId, type ReactNode } from 'react'
import { Braces, FileText, ImageIcon, Link2, Video } from 'lucide-react'

import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { parseTemplateComponents, templatePlaceholders } from '@/lib/templates'
import type { ButtonVariableBinding, HeaderMediaBinding, Template, VariableBinding, VariableMapping } from '@/lib/types'
import { resolveVariables, type PreviewContact } from '@/lib/variables'
import { cn } from '@/lib/utils'
import { WhatsAppPreview } from './WhatsAppPreview'

// ───────────────────────── helpers ─────────────────────────

const FIELD_HINTS: Record<string, 'name' | 'phone' | 'email'> = {
  name: 'name',
  first_name: 'name',
  firstname: 'name',
  full_name: 'name',
  customer_name: 'name',
  customer: 'name',
  phone: 'phone',
  mobile: 'phone',
  phone_number: 'phone',
  email: 'email',
}

function defaultBinding(placeholder: string, index: number): VariableBinding {
  const hint = FIELD_HINTS[placeholder.toLowerCase()]
  if (hint) return { source: 'field', key: hint, value: '', fallback: hint === 'name' ? 'there' : '' }
  if (index === 0 && /^\d+$/.test(placeholder)) return { source: 'field', key: 'name', value: '', fallback: 'there' }
  return { source: 'static', key: '', value: '', fallback: '' }
}

function headerMediaType(format: string | undefined): HeaderMediaBinding['type'] | null {
  if (format === 'IMAGE') return 'image'
  if (format === 'VIDEO') return 'video'
  if (format === 'DOCUMENT') return 'document'
  return null
}

/**
 * Build a mapping sized to the template's placeholders, keeping any existing
 * bindings in place (by position) so switching back and forth is lossless.
 */
export function mappingForTemplate(template: Pick<Template, 'components'> | null | undefined, prev?: VariableMapping | null): VariableMapping {
  if (!template) return {}
  const ph = templatePlaceholders(template.components)
  const parsed = parseTemplateComponents(template.components)
  const mapping: VariableMapping = {
    body: ph.body.map((p, i) => prev?.body?.[i] ?? defaultBinding(p, i)),
    header: ph.header.map((p, i) => prev?.header?.[i] ?? defaultBinding(p, i)),
    buttons: ph.buttons.map(({ index }) => {
      const existing = prev?.buttons?.find((b) => b.index === index)
      return existing ?? { index, source: 'static', key: '', value: '', fallback: '' }
    }),
  }
  const mediaType = headerMediaType(parsed.header?.format)
  if (mediaType) mapping.headerMedia = { type: mediaType, url: prev?.headerMedia?.url ?? '' }
  return mapping
}

function bindingError(b: VariableBinding | undefined, label: string): string | null {
  if (!b) return `${label}: not mapped`
  if (b.source === 'static' && !b.value?.trim()) return `${label}: enter a value`
  if (b.source === 'attribute' && !b.key?.trim()) return `${label}: enter the attribute name`
  return null
}

/** Validation messages for a mapping against its template (empty = valid). */
export function mappingErrors(template: Pick<Template, 'components'> | null | undefined, mapping: VariableMapping | null | undefined): string[] {
  if (!template) return []
  const ph = templatePlaceholders(template.components)
  const errors: string[] = []
  ph.header.forEach((p, i) => {
    const e = bindingError(mapping?.header?.[i], `Header {{${p}}}`)
    if (e) errors.push(e)
  })
  ph.body.forEach((p, i) => {
    const e = bindingError(mapping?.body?.[i], `Body {{${p}}}`)
    if (e) errors.push(e)
  })
  ph.buttons.forEach(({ index, button }) => {
    const b = mapping?.buttons?.find((x) => x.index === index)
    const e = bindingError(b, `Button “${button.text ?? index + 1}”`)
    if (e) errors.push(e)
  })
  if (ph.headerNeedsMedia) {
    const url = mapping?.headerMedia?.url?.trim() ?? ''
    if (!url) errors.push('Header media: enter a public https URL')
    else if (!/^https?:\/\/\S+$/i.test(url)) errors.push('Header media: the URL must start with https://')
  }
  return errors
}

/** Strip empty optional fields before saving/sending. */
export function cleanMapping(mapping: VariableMapping): VariableMapping {
  const clean = <T extends VariableBinding>(b: T): T => ({
    ...b,
    key: b.key?.trim() || undefined,
    value: b.value ?? '',
    fallback: b.fallback?.trim() || undefined,
  })
  return {
    body: mapping.body?.map(clean) ?? [],
    header: mapping.header?.map(clean) ?? [],
    buttons: mapping.buttons?.map(clean) ?? [],
    ...(mapping.headerMedia?.url ? { headerMedia: { ...mapping.headerMedia, url: mapping.headerMedia.url.trim() } } : {}),
  }
}

// ───────────────────────── binding row ─────────────────────────

type SourceValue = 'field:name' | 'field:phone' | 'field:email' | 'attribute' | 'static'

const SOURCE_OPTIONS: { value: SourceValue; label: string }[] = [
  { value: 'field:name', label: 'Contact name' },
  { value: 'field:phone', label: 'Phone number' },
  { value: 'field:email', label: 'Email' },
  { value: 'attribute', label: 'Custom attribute' },
  { value: 'static', label: 'Fixed text' },
]

function toSourceValue(b: VariableBinding): SourceValue {
  if (b.source === 'field') return `field:${(b.key as 'name' | 'phone' | 'email') ?? 'name'}`
  return b.source
}

function BindingRow<T extends VariableBinding>({
  label,
  binding,
  onChange,
  attributeKeys,
  staticOnly,
  staticPlaceholder = 'Value',
}: {
  label: ReactNode
  binding: T
  onChange: (b: T) => void
  attributeKeys?: string[]
  staticOnly?: boolean
  staticPlaceholder?: string
}) {
  const id = useId()
  const source = toSourceValue(binding)
  const setSource = (v: SourceValue) => {
    if (v.startsWith('field:')) onChange({ ...binding, source: 'field', key: v.slice(6) })
    else if (v === 'attribute') onChange({ ...binding, source: 'attribute', key: attributeKeys?.[0] ?? '' })
    else onChange({ ...binding, source: 'static', key: '' })
  }

  return (
    <div className="grid gap-2 rounded-lg border bg-background/60 p-2.5 sm:grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_minmax(0,1fr)] sm:items-center">
      <div className="flex min-w-0 items-center gap-2 text-sm font-medium">{label}</div>
      {staticOnly ? null : (
        <Select value={source} onValueChange={(v) => setSource(v as SourceValue)}>
          <SelectTrigger className="w-full" aria-label="Value source">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SOURCE_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      <div className={cn('grid min-w-0 gap-2', staticOnly && 'sm:col-span-2', binding.source !== 'static' && 'grid-cols-2')}>
        {binding.source === 'attribute' ? (
          <>
            <Input
              list={attributeKeys?.length ? `${id}-attrs` : undefined}
              value={binding.key ?? ''}
              onChange={(e) => onChange({ ...binding, key: e.target.value })}
              placeholder="Attribute, e.g. city"
              aria-label="Attribute name"
              className="font-mono text-sm"
            />
            {attributeKeys?.length ? (
              <datalist id={`${id}-attrs`}>
                {attributeKeys.map((k) => (
                  <option key={k} value={k} />
                ))}
              </datalist>
            ) : null}
          </>
        ) : null}
        {binding.source === 'static' ? (
          <Input
            value={binding.value ?? ''}
            onChange={(e) => onChange({ ...binding, value: e.target.value })}
            placeholder={staticPlaceholder}
            aria-label="Fixed value"
          />
        ) : null}
        {binding.source !== 'static' ? (
          <Input
            value={binding.fallback ?? ''}
            onChange={(e) => onChange({ ...binding, fallback: e.target.value })}
            placeholder="Fallback if empty"
            aria-label="Fallback value"
            className={cn(binding.source === 'field' && 'col-span-2')}
          />
        ) : null}
      </div>
    </div>
  )
}

const Chip = ({ children }: { children: ReactNode }) => (
  <span className="inline-flex h-6 shrink-0 items-center rounded-md bg-highlight/25 px-1.5 font-mono text-xs text-highlight-foreground dark:bg-highlight/15 dark:text-highlight">
    {children}
  </span>
)

// ───────────────────────── editor ─────────────────────────

export type VariableMappingEditorProps = {
  template: Template
  value: VariableMapping
  onChange: (mapping: VariableMapping) => void
  /** Suggestions for attribute keys (from contacts.attributes). */
  attributeKeys?: string[]
  className?: string
}

/**
 * Map each template placeholder to a contact field, attribute or fixed text
 * (with fallback). Shape matches PLAN §4 `VariableMapping`.
 * Use `mappingForTemplate(template, prev)` to (re)size `value` when the template changes.
 */
export function VariableMappingEditor({ template, value, onChange, attributeKeys, className }: VariableMappingEditorProps) {
  const ph = templatePlaceholders(template.components)
  const parsed = parseTemplateComponents(template.components)
  const hasAny = ph.body.length || ph.header.length || ph.buttons.length || ph.headerNeedsMedia

  if (!hasAny) {
    return (
      <p className={cn('flex items-center gap-2 rounded-lg border border-dashed px-3 py-2.5 text-sm text-muted-foreground', className)}>
        <Braces className="size-4 shrink-0" aria-hidden />
        This template has no variables — it’s sent exactly as approved.
      </p>
    )
  }

  const setBody = (i: number, b: VariableBinding) => onChange({ ...value, body: (value.body ?? []).map((x, idx) => (idx === i ? b : x)) })
  const setHeader = (i: number, b: VariableBinding) => onChange({ ...value, header: (value.header ?? []).map((x, idx) => (idx === i ? b : x)) })
  const setButton = (b: ButtonVariableBinding) =>
    onChange({ ...value, buttons: (value.buttons ?? []).map((x) => (x.index === b.index ? b : x)) })

  const MediaIcon = parsed.header?.format === 'VIDEO' ? Video : parsed.header?.format === 'DOCUMENT' ? FileText : ImageIcon

  return (
    <div className={cn('space-y-4', className)}>
      {ph.headerNeedsMedia ? (
        <section className="space-y-2">
          <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Header {parsed.header?.format.toLowerCase()}</h4>
          <div className="flex items-center gap-2">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
              <MediaIcon className="size-4" aria-hidden />
            </span>
            <Input
              type="url"
              inputMode="url"
              value={value.headerMedia?.url ?? ''}
              onChange={(e) =>
                onChange({
                  ...value,
                  headerMedia: { type: headerMediaType(parsed.header?.format) ?? 'image', url: e.target.value },
                })
              }
              placeholder="https://example.com/banner.jpg"
              aria-label="Header media URL"
            />
          </div>
          <p className="text-xs text-muted-foreground">Public https link WhatsApp can download (JPG/PNG ≤ 5 MB, MP4 ≤ 16 MB, PDF ≤ 100 MB).</p>
        </section>
      ) : null}

      {ph.header.length ? (
        <section className="space-y-2">
          <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Header</h4>
          {ph.header.map((p, i) => (
            <BindingRow
              key={`h-${p}`}
              label={<Chip>{`{{${p}}}`}</Chip>}
              binding={value.header?.[i] ?? defaultBinding(p, i)}
              onChange={(b) => setHeader(i, b)}
              attributeKeys={attributeKeys}
            />
          ))}
        </section>
      ) : null}

      {ph.body.length ? (
        <section className="space-y-2">
          <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Body</h4>
          {ph.body.map((p, i) => (
            <BindingRow
              key={`b-${p}`}
              label={<Chip>{`{{${p}}}`}</Chip>}
              binding={value.body?.[i] ?? defaultBinding(p, i)}
              onChange={(b) => setBody(i, b)}
              attributeKeys={attributeKeys}
            />
          ))}
        </section>
      ) : null}

      {ph.buttons.length ? (
        <section className="space-y-2">
          <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Buttons</h4>
          {ph.buttons.map(({ index, button }) => {
            const binding = value.buttons?.find((b) => b.index === index) ?? { index, source: 'static' as const, value: '' }
            return (
              <BindingRow
                key={`btn-${index}`}
                label={
                  <span className="flex min-w-0 items-center gap-1.5">
                    <Link2 className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                    <span className="truncate">{button.text || (button.type === 'COPY_CODE' ? 'Coupon code' : `Button ${index + 1}`)}</span>
                  </span>
                }
                binding={binding}
                onChange={setButton}
                attributeKeys={attributeKeys}
                staticPlaceholder={button.type === 'COPY_CODE' ? 'Coupon code, e.g. SAVE20' : 'URL suffix, e.g. order/123'}
              />
            )
          })}
        </section>
      ) : null}
    </div>
  )
}

/** Live preview of a template with a mapping resolved against a contact. */
export function MappedTemplatePreview({
  template,
  mapping,
  contact,
  businessName,
  frame = true,
  className,
}: {
  template: Template
  mapping: VariableMapping
  contact: PreviewContact | null | undefined
  businessName?: string | null
  frame?: boolean
  className?: string
}) {
  const resolved = resolveVariables(mapping, contact, { prettyPhone: true })
  const ph = templatePlaceholders(template.components)
  // Keep incomplete bindings as highlighted {{placeholders}} instead of "-".
  const incomplete = (b: VariableBinding | undefined) => !b || (b.source === 'static' && !b.value?.trim()) || (b.source === 'attribute' && !b.key?.trim())
  const body = resolved.body.map((v, i) => (incomplete(mapping.body?.[i]) ? '' : v))
  const header = resolved.header.map((v, i) => (incomplete(mapping.header?.[i]) ? '' : v))
  const url = mapping.headerMedia?.url?.trim()
  return (
    <WhatsAppPreview
      components={template.components}
      bodyValues={ph.body.length ? body : undefined}
      headerValues={ph.header.length ? header : undefined}
      headerMediaUrl={url && /^https?:\/\//.test(url) && mapping.headerMedia?.type === 'image' ? url : null}
      businessName={businessName}
      frame={frame}
      useExamples={false}
      className={className}
    />
  )
}
