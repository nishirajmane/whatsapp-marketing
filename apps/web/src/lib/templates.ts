/**
 * WhatsApp template helpers: parse Meta `components`, extract & substitute
 * placeholders, and render WhatsApp text formatting to React nodes.
 */
import { createElement, Fragment, type ReactNode } from 'react'

import type {
  TemplateBodyComponent,
  TemplateButton,
  TemplateButtonsComponent,
  TemplateComponent,
  TemplateFooterComponent,
  TemplateHeaderComponent,
} from './types'

export const PLACEHOLDER_REGEX = /\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g

export type ParsedTemplate = {
  header: TemplateHeaderComponent | null
  body: TemplateBodyComponent | null
  footer: TemplateFooterComponent | null
  buttons: TemplateButton[]
}

/** Split Meta template components into header/body/footer/buttons. */
export function parseTemplateComponents(components: TemplateComponent[] | null | undefined): ParsedTemplate {
  const result: ParsedTemplate = { header: null, body: null, footer: null, buttons: [] }
  for (const c of components ?? []) {
    const type = String((c as { type?: string }).type ?? '').toUpperCase()
    if (type === 'HEADER') result.header = c as TemplateHeaderComponent
    else if (type === 'BODY') result.body = c as TemplateBodyComponent
    else if (type === 'FOOTER') result.footer = c as TemplateFooterComponent
    else if (type === 'BUTTONS') result.buttons = (c as TemplateButtonsComponent).buttons ?? []
  }
  return result
}

/** Ordered, de-duplicated placeholder names: "Hi {{1}}, {{2}} {{1}}" → ["1","2"]. */
export function extractPlaceholders(text: string | null | undefined): string[] {
  if (!text) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const m of text.matchAll(PLACEHOLDER_REGEX)) {
    const key = m[1]!
    if (!seen.has(key)) {
      seen.add(key)
      out.push(key)
    }
  }
  return out
}

/** Placeholders per section, for building variable-mapping UIs. */
export function templatePlaceholders(components: TemplateComponent[] | null | undefined) {
  const t = parseTemplateComponents(components)
  return {
    header: t.header?.format === 'TEXT' ? extractPlaceholders(t.header.text) : [],
    body: extractPlaceholders(t.body?.text),
    /** buttons whose URL contains a variable (dynamic URL suffix) */
    buttons: t.buttons
      .map((b, index) => ({ index, button: b, placeholders: extractPlaceholders(b.url) }))
      .filter((b) => b.placeholders.length > 0 || b.button.type === 'COPY_CODE'),
    headerNeedsMedia: !!t.header && ['IMAGE', 'VIDEO', 'DOCUMENT'].includes(t.header.format),
  }
}

export type TemplateValues = string[] | Record<string, string | null | undefined>

/**
 * Substitute placeholders. `values` can be an array (by placeholder order of
 * appearance — same rule as VariableMapping.body) or a record by name.
 * Missing values are kept as `{{name}}` unless `missing` is provided.
 */
export function renderTemplateText(
  text: string | null | undefined,
  values?: TemplateValues,
  { missing }: { missing?: (name: string) => string } = {},
): string {
  if (!text) return ''
  const order = extractPlaceholders(text)
  return text.replace(PLACEHOLDER_REGEX, (match, name: string) => {
    let v: string | null | undefined
    if (Array.isArray(values)) v = values[order.indexOf(name)]
    else if (values) v = values[name]
    if (v !== undefined && v !== null && v !== '') return v
    return missing ? missing(name) : match
  })
}

/** Example values from the template definition (for previews). */
export function exampleBodyValues(body: TemplateBodyComponent | null | undefined): string[] {
  if (!body?.example) return []
  if (body.example.body_text?.[0]) return body.example.body_text[0]
  if (body.example.body_text_named_params) return body.example.body_text_named_params.map((p) => p.example)
  return []
}

export function exampleHeaderValues(header: TemplateHeaderComponent | null | undefined): string[] {
  if (!header?.example) return []
  if (header.example.header_text) return header.example.header_text
  if (header.example.header_text_named_params) return header.example.header_text_named_params.map((p) => p.example)
  return []
}

/** Plain-text body preview (for lists): formatting markers stripped. */
export function templatePreviewText(components: TemplateComponent[] | null | undefined, max = 140): string {
  const body = parseTemplateComponents(components).body?.text ?? ''
  const plain = stripWhatsAppFormatting(body).replace(/\s+/g, ' ').trim()
  return plain.length > max ? `${plain.slice(0, max - 1)}…` : plain
}

// ───────────────────────── WhatsApp formatting ─────────────────────────

export function stripWhatsAppFormatting(text: string): string {
  return text
    .replace(/```([\s\S]*?)```/g, '$1')
    .replace(/(^|[^\w])\*([^*\n]+)\*(?=[^\w]|$)/g, '$1$2')
    .replace(/(^|[^\w])_([^_\n]+)_(?=[^\w]|$)/g, '$1$2')
    .replace(/(^|[^\w])~([^~\n]+)~(?=[^\w]|$)/g, '$1$2')
}

export type FormatOptions = {
  /** Render unresolved {{placeholders}} as highlighted chips. */
  highlightPlaceholders?: boolean
  /** Turn URLs into links (default true). */
  linkify?: boolean
}

const INLINE_RULES: { marker: string; tag: string; className?: string }[] = [
  { marker: '*', tag: 'strong', className: 'font-semibold' },
  { marker: '_', tag: 'em' },
  { marker: '~', tag: 's' },
  { marker: '`', tag: 'code', className: 'rounded bg-black/5 px-1 font-mono text-[0.92em] dark:bg-white/10' },
]

const URL_REGEX = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g

let keySeq = 0
const k = () => `wa-${keySeq++}`

function renderPlain(text: string, opts: FormatOptions): ReactNode[] {
  const nodes: ReactNode[] = []
  // placeholders + urls + newlines
  const pattern = new RegExp(
    `${opts.highlightPlaceholders ? PLACEHOLDER_REGEX.source + '|' : ''}${opts.linkify === false ? '' : URL_REGEX.source + '|'}(\\n)`,
    'g',
  )
  let last = 0
  for (const m of text.matchAll(pattern)) {
    const idx = m.index ?? 0
    if (idx > last) nodes.push(text.slice(last, idx))
    const token = m[0]
    if (token === '\n') nodes.push(createElement('br', { key: k() }))
    else if (token.startsWith('{{'))
      nodes.push(
        createElement(
          'span',
          {
            key: k(),
            className:
              'rounded-[4px] bg-highlight/25 px-1 font-mono text-[0.85em] text-highlight-foreground dark:bg-highlight/20 dark:text-highlight',
          },
          token.replace(/\s+/g, ''),
        ),
      )
    else
      nodes.push(
        createElement(
          'a',
          {
            key: k(),
            href: token,
            target: '_blank',
            rel: 'noopener noreferrer',
            className: 'text-wa-link underline-offset-2 hover:underline break-all',
          },
          token,
        ),
      )
    last = idx + token.length
  }
  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

function renderInline(text: string, opts: FormatOptions, depth = 0): ReactNode[] {
  if (depth > 4) return renderPlain(text, opts)
  // Find the earliest formatting span among all markers.
  let best: { start: number; end: number; rule: (typeof INLINE_RULES)[number] } | null = null
  for (const rule of INLINE_RULES) {
    const m = rule.marker === '*' ? '\\*' : rule.marker
    const re = new RegExp(`(^|[^\\w${m}])${m}(?=\\S)([^${m}\\n]*?\\S)${m}(?=[^\\w${m}]|$)`)
    const match = re.exec(text)
    if (match) {
      const start = match.index + match[1]!.length
      const end = start + match[2]!.length + 2
      if (!best || start < best.start) best = { start, end, rule }
    }
  }
  if (!best) return renderPlain(text, opts)
  const inner = text.slice(best.start + 1, best.end - 1)
  return [
    ...renderPlain(text.slice(0, best.start), opts),
    createElement(
      best.rule.tag,
      { key: k(), className: best.rule.className },
      ...(best.rule.marker === '`' ? [inner] : renderInline(inner, opts, depth + 1)),
    ),
    ...renderInline(text.slice(best.end), opts, depth),
  ]
}

/**
 * Render WhatsApp-formatted text (*bold* _italic_ ~strike~ ```mono``` `code`)
 * to React nodes. Newlines become <br/>, URLs become links.
 */
export function formatWhatsAppText(text: string | null | undefined, opts: FormatOptions = {}): ReactNode {
  if (!text) return null
  const parts = text.split(/```([\s\S]*?)```/g)
  const children: ReactNode[] = parts.map((part, i) =>
    i % 2 === 1
      ? createElement('code', { key: k(), className: part.includes('\n') ? 'block whitespace-pre-wrap font-mono text-[0.92em]' : 'whitespace-pre-wrap font-mono text-[0.92em]' }, part)
      : createElement(Fragment, { key: k() }, ...renderInline(part, opts)),
  )
  return createElement(Fragment, null, ...children)
}

/** Meta template name rule: lowercase letters, digits, underscores (max 512). */
export function toTemplateName(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9_\s]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 512)
}

/** Common template languages for selects. */
export const TEMPLATE_LANGUAGES: { code: string; label: string }[] = [
  { code: 'en_US', label: 'English (US)' },
  { code: 'en_GB', label: 'English (UK)' },
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'Hindi' },
  { code: 'mr', label: 'Marathi' },
  { code: 'gu', label: 'Gujarati' },
  { code: 'ta', label: 'Tamil' },
  { code: 'te', label: 'Telugu' },
  { code: 'kn', label: 'Kannada' },
  { code: 'ml', label: 'Malayalam' },
  { code: 'bn', label: 'Bengali' },
  { code: 'pa', label: 'Punjabi' },
  { code: 'ur', label: 'Urdu' },
  { code: 'ar', label: 'Arabic' },
  { code: 'es', label: 'Spanish' },
  { code: 'pt_BR', label: 'Portuguese (BR)' },
  { code: 'fr', label: 'French' },
  { code: 'de', label: 'German' },
  { code: 'id', label: 'Indonesian' },
]
