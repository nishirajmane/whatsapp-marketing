import { useId, type ReactNode } from 'react'
import { Link2, Ticket } from 'lucide-react'

import { MediaPicker } from '@/components/shared/MediaPicker'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { exampleBodyValues, exampleHeaderValues, parseTemplateComponents, templatePlaceholders } from '@/lib/templates'
import type { ButtonVariableBinding, MediaAsset, Template, VariableBinding, VariableMapping, VariableSource } from '@/lib/types'
import { useMedia } from '@/pages/media/useMedia'
import { isHttpsUrl } from '../../wizard/wizardModel'

const SOURCES: { value: VariableSource; label: string }[] = [
  { value: 'field', label: 'Contact field' },
  { value: 'attribute', label: 'Contact attribute' },
  { value: 'static', label: 'Static text' },
]
const FIELDS = [
  { value: 'name', label: 'Name' },
  { value: 'phone', label: 'Phone number' },
  { value: 'email', label: 'Email' },
]

function BindingRow({
  name,
  example,
  binding,
  onChange,
  attributeKeys,
  showErrors,
}: {
  name: string
  example?: string
  binding: VariableBinding
  onChange: (b: VariableBinding) => void
  attributeKeys: string[]
  showErrors: boolean
}) {
  const id = useId()
  const listId = `${id}-attrs`
  const missingKey = binding.source === 'attribute' && !binding.key?.trim()
  const missingValue = binding.source === 'static' && !binding.value?.trim()

  return (
    <div className="grid gap-3 rounded-lg border bg-background/60 p-3 md:grid-cols-[88px_minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1fr)] md:items-start">
      <div className="flex items-center gap-2 md:flex-col md:items-start md:gap-1 md:pt-1.5">
        <span className="rounded-md bg-highlight/25 px-1.5 py-0.5 font-mono text-xs font-medium text-highlight-foreground dark:bg-highlight/20 dark:text-highlight">
          {`{{${name}}}`}
        </span>
        {example ? (
          <span className="truncate text-[11px] text-muted-foreground" title={example}>
            e.g. {example}
          </span>
        ) : null}
      </div>
      <Field>
        <FieldLabel htmlFor={`${id}-src`} className="text-xs md:sr-only">
          Source
        </FieldLabel>
        <Select
          value={binding.source}
          onValueChange={(v) => {
            const source = v as VariableSource
            onChange({
              ...binding,
              source,
              key: source === 'field' ? 'name' : source === 'attribute' ? '' : '',
              value: source === 'static' ? (binding.value ?? '') : '',
            })
          }}
        >
          <SelectTrigger id={`${id}-src`} className="w-full" aria-label={`Source for {{${name}}}`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SOURCES.map((s) => (
              <SelectItem key={s.value} value={s.value}>
                {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      {binding.source === 'field' ? (
        <Field>
          <FieldLabel htmlFor={`${id}-key`} className="text-xs md:sr-only">
            Field
          </FieldLabel>
          <Select value={binding.key || 'name'} onValueChange={(v) => onChange({ ...binding, key: v })}>
            <SelectTrigger id={`${id}-key`} className="w-full" aria-label={`Contact field for {{${name}}}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FIELDS.map((f) => (
                <SelectItem key={f.value} value={f.value}>
                  {f.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      ) : binding.source === 'attribute' ? (
        <Field data-invalid={showErrors && missingKey}>
          <FieldLabel htmlFor={`${id}-key`} className="text-xs md:sr-only">
            Attribute key
          </FieldLabel>
          <Input
            id={`${id}-key`}
            list={listId}
            value={binding.key ?? ''}
            onChange={(e) => onChange({ ...binding, key: e.target.value.trim() })}
            placeholder={attributeKeys[0] ? `e.g. ${attributeKeys[0]}` : 'e.g. city'}
            className="font-mono"
            aria-label={`Attribute key for {{${name}}}`}
            aria-invalid={showErrors && missingKey}
          />
          <datalist id={listId}>
            {attributeKeys.map((k) => (
              <option key={k} value={k} />
            ))}
          </datalist>
          {showErrors && missingKey ? <FieldError>Enter an attribute key</FieldError> : null}
        </Field>
      ) : (
        <Field data-invalid={showErrors && missingValue}>
          <FieldLabel htmlFor={`${id}-val`} className="text-xs md:sr-only">
            Text
          </FieldLabel>
          <Input
            id={`${id}-val`}
            value={binding.value ?? ''}
            onChange={(e) => onChange({ ...binding, value: e.target.value })}
            placeholder={example ? `e.g. ${example}` : 'Same text for everyone'}
            maxLength={1024}
            aria-label={`Text for {{${name}}}`}
            aria-invalid={showErrors && missingValue}
          />
          {showErrors && missingValue ? <FieldError>Enter the text to send</FieldError> : null}
        </Field>
      )}

      {binding.source !== 'static' ? (
        <Field>
          <FieldLabel htmlFor={`${id}-fb`} className="text-xs md:sr-only">
            Fallback
          </FieldLabel>
          <Input
            id={`${id}-fb`}
            value={binding.fallback ?? ''}
            onChange={(e) => onChange({ ...binding, fallback: e.target.value })}
            placeholder="Fallback if empty"
            maxLength={200}
            aria-label={`Fallback for {{${name}}}`}
          />
        </Field>
      ) : (
        <div className="hidden md:block" />
      )}
    </div>
  )
}

function SectionTitle({ children, hint }: { children: ReactNode; hint?: string }) {
  return (
    <div className="mb-2">
      <p className="text-sm font-medium">{children}</p>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  )
}

export function VariableMappingEditor({
  template,
  mapping,
  onChange,
  attributeKeys,
  showErrors,
}: {
  template: Template
  mapping: VariableMapping
  onChange: (m: VariableMapping) => void
  attributeKeys: string[]
  showErrors: boolean
}) {
  const p = templatePlaceholders(template.components)
  const parsed = parseTemplateComponents(template.components)
  const bodyExamples = exampleBodyValues(parsed.body)
  const headerExamples = exampleHeaderValues(parsed.header)
  const hasAny = p.body.length + p.header.length + p.buttons.length > 0 || p.headerNeedsMedia

  const setBinding = (section: 'body' | 'header', i: number, b: VariableBinding) => {
    const list = [...(mapping[section] ?? [])]
    list[i] = b
    onChange({ ...mapping, [section]: list })
  }
  const setButton = (index: number, value: string) => {
    const list: ButtonVariableBinding[] = [...(mapping.buttons ?? [])]
    const at = list.findIndex((b) => b.index === index)
    const next: ButtonVariableBinding = { index, source: 'static', value }
    if (at === -1) list.push(next)
    else list[at] = next
    onChange({ ...mapping, buttons: list })
  }

  if (!hasAny) {
    return <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">This template has no variables — every recipient gets the same message.</p>
  }

  const mediaType = mapping.headerMedia?.type ?? (parsed.header?.format.toLowerCase() as 'image' | 'video' | 'document' | undefined)
  const mediaInvalid = showErrors && p.headerNeedsMedia && !isHttpsUrl(mapping.headerMedia?.url)

  return (
    <div className="flex flex-col gap-5">
      {p.headerNeedsMedia && mediaType ? (
        <div>
          <SectionTitle hint={mediaType === 'image' ? 'Picked from your media library. Same image for every recipient.' : 'A public https:// link Meta can download. Same file for every recipient.'}>
            Header {mediaType}
          </SectionTitle>
          {mediaType === 'image' ? (
            <HeaderImagePicker
              url={mapping.headerMedia?.url ?? ''}
              invalid={mediaInvalid}
              onPick={(asset) => onChange({ ...mapping, headerMedia: { type: 'image', url: asset.public_url } })}
            />
          ) : (
          <div className="grid gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Field data-invalid={mediaInvalid}>
              <FieldLabel htmlFor="hdr-media" className="sr-only">
                Header {mediaType} URL
              </FieldLabel>
              <Input
                id="hdr-media"
                type="url"
                inputMode="url"
                value={mapping.headerMedia?.url ?? ''}
                onChange={(e) => onChange({ ...mapping, headerMedia: { ...mapping.headerMedia, type: mediaType, url: e.target.value.trim() } })}
                placeholder={mediaType === 'video' ? 'https://cdn.example.com/promo.mp4' : 'https://cdn.example.com/brochure.pdf'}
                aria-invalid={mediaInvalid}
              />
              {mediaInvalid ? <FieldError>Enter a valid https:// URL</FieldError> : null}
            </Field>
            {mediaType === 'document' ? (
              <Field>
                <FieldLabel htmlFor="hdr-filename" className="sr-only">
                  File name
                </FieldLabel>
                <Input
                  id="hdr-filename"
                  value={mapping.headerMedia?.filename ?? ''}
                  onChange={(e) =>
                    onChange({ ...mapping, headerMedia: { type: mediaType, url: mapping.headerMedia?.url ?? '', filename: e.target.value || undefined } })
                  }
                  placeholder="File name (optional)"
                />
              </Field>
            ) : null}
          </div>
          )}
        </div>
      ) : null}

      {p.header.length ? (
        <div>
          <SectionTitle>Header variable</SectionTitle>
          <div className="flex flex-col gap-2">
            {p.header.map((name, i) => (
              <BindingRow
                key={`h-${name}`}
                name={name}
                example={headerExamples[i]}
                binding={mapping.header?.[i] ?? { source: 'field', key: 'name' }}
                onChange={(b) => setBinding('header', i, b)}
                attributeKeys={attributeKeys}
                showErrors={showErrors}
              />
            ))}
          </div>
        </div>
      ) : null}

      {p.body.length ? (
        <div>
          <SectionTitle hint="Personalise each placeholder with contact data or fixed text. Fallbacks are used when a contact has no value.">
            Body variables
          </SectionTitle>
          <div className="hidden px-3 pb-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase md:grid md:grid-cols-[88px_minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1fr)] md:gap-3">
            <span>Variable</span>
            <span>Source</span>
            <span>Value</span>
            <span>Fallback</span>
          </div>
          <div className="flex flex-col gap-2">
            {p.body.map((name, i) => (
              <BindingRow
                key={`b-${name}`}
                name={name}
                example={bodyExamples[i]}
                binding={mapping.body?.[i] ?? { source: 'field', key: 'name' }}
                onChange={(b) => setBinding('body', i, b)}
                attributeKeys={attributeKeys}
                showErrors={showErrors}
              />
            ))}
          </div>
        </div>
      ) : null}

      {p.buttons.length ? (
        <div>
          <SectionTitle hint="Button values are the same for every recipient.">Buttons</SectionTitle>
          <div className="flex flex-col gap-2">
            {p.buttons.map(({ index, button }) => {
              const value = mapping.buttons?.find((b) => b.index === index)?.value ?? ''
              const isCode = button.type === 'COPY_CODE'
              const invalid = showErrors && !value.trim()
              const base = (button.url ?? '').replace(/\{\{\s*\w+\s*\}\}.*$/, '')
              return (
                <Field key={index} data-invalid={invalid} className="rounded-lg border bg-background/60 p-3">
                  <FieldLabel htmlFor={`btn-${index}`} className="flex items-center gap-2">
                    {isCode ? <Ticket className="size-4 text-muted-foreground" aria-hidden /> : <Link2 className="size-4 text-muted-foreground" aria-hidden />}
                    {isCode ? 'Offer code' : `“${button.text ?? 'Website'}” URL suffix`}
                  </FieldLabel>
                  <Input
                    id={`btn-${index}`}
                    value={value}
                    onChange={(e) => setButton(index, e.target.value)}
                    className={isCode ? 'font-mono uppercase' : 'font-mono'}
                    maxLength={isCode ? 15 : 500}
                    placeholder={isCode ? 'SUMMER25' : 'summer-sale'}
                    aria-invalid={invalid}
                  />
                  {!isCode ? (
                    <FieldDescription className="truncate font-mono text-[11px]">
                      {base}
                      <span className="text-foreground">{value || '…'}</span>
                    </FieldDescription>
                  ) : null}
                  {invalid ? <FieldError>{isCode ? 'Enter the offer code' : 'Enter the URL value'}</FieldError> : null}
                </Field>
              )
            })}
          </div>
        </div>
      ) : null}
    </div>
  )
}

/** Header image from the media library. Stores the public URL in the mapping (same shape as before). */
function HeaderImagePicker({ url, invalid, onPick }: { url: string; invalid: boolean; onPick: (asset: MediaAsset) => void }) {
  const media = useMedia()
  const asset = media.data?.find((a) => a.public_url === url) ?? null
  return (
    <div className="flex flex-col gap-1.5">
      <MediaPicker id="hdr-media" value={asset} previewUrl={url || null} invalid={invalid} onChange={onPick} />
      {invalid ? <p className="text-xs text-destructive">Choose a header image</p> : null}
    </div>
  )
}
