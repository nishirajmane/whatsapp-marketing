/**
 * Template builder model: form schema (zod), validation of Meta's rules and
 * conversion to the exact Meta `components` array.
 */
import { z } from 'zod'

import { extractPlaceholders } from '@/lib/templates'
import type { MediaAsset, TemplateButton, TemplateCategory, TemplateComponent } from '@/lib/types'

export const NAME_REGEX = /^[a-z0-9_]{1,512}$/
export const LIMITS = { headerText: 60, body: 1024, footer: 60, buttonText: 25, buttons: 10, urlButtons: 2, phoneButtons: 1, copyCode: 15 }

export type HeaderType = 'NONE' | 'TEXT' | 'IMAGE' | 'VIDEO' | 'DOCUMENT'
export type ButtonKind = 'QUICK_REPLY' | 'URL' | 'PHONE_NUMBER' | 'COPY_CODE'

/** Live slug while typing (keeps a trailing underscore so the next word can follow). */
export function slugifyName(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\s\-.]+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 512)
}

const buttonSchema = z.object({
  id: z.string(),
  type: z.enum(['QUICK_REPLY', 'URL', 'PHONE_NUMBER', 'COPY_CODE']),
  text: z.string(),
  url: z.string(),
  urlDynamic: z.boolean(),
  urlExample: z.string(),
  phone: z.string(),
  code: z.string(),
})
export type ButtonDraft = z.infer<typeof buttonSchema>

export const templateFormSchema = z
  .object({
    name: z
      .string()
      .min(1, 'Give your template a name')
      .regex(NAME_REGEX, 'Use lowercase letters, numbers and underscores only'),
    category: z.enum(['MARKETING', 'UTILITY', 'AUTHENTICATION']),
    language: z.string().min(2, 'Choose a language'),
    headerType: z.enum(['NONE', 'TEXT', 'IMAGE', 'VIDEO', 'DOCUMENT']),
    headerText: z.string(),
    headerExample: z.string(),
    /** IMAGE header: library asset. Sent to the API as `headerMedia.assetId`, never as a client component. */
    headerAsset: z.custom<MediaAsset | null>(),
    body: z.string(),
    bodyExamples: z.record(z.string(), z.string().optional()),
    footer: z.string(),
    buttons: z.array(buttonSchema),
    // authentication
    authSecurity: z.boolean(),
    authExpiry: z.string(),
    authButtonText: z.string(),
  })
  .superRefine((v, ctx) => {
    const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path, message })

    if (v.category === 'AUTHENTICATION') {
      if (v.authExpiry) {
        const n = Number(v.authExpiry)
        if (!Number.isInteger(n) || n < 1 || n > 90) issue(['authExpiry'], 'Between 1 and 90 minutes')
      }
      if (!v.authButtonText.trim()) issue(['authButtonText'], 'Button text is required')
      else if (v.authButtonText.length > LIMITS.buttonText) issue(['authButtonText'], `Max ${LIMITS.buttonText} characters`)
      return
    }

    // header
    if (v.headerType === 'TEXT') {
      const text = v.headerText.trim()
      if (!text) issue(['headerText'], 'Header text is required (or choose “None”)')
      else if (text.length > LIMITS.headerText) issue(['headerText'], `Max ${LIMITS.headerText} characters`)
      const vars = extractPlaceholders(text)
      if (vars.length > 1) issue(['headerText'], 'Headers support at most one variable')
      else if (vars.length === 1) {
        if (vars[0] !== '1') issue(['headerText'], 'Use {{1}} for the header variable')
        if (!v.headerExample.trim()) issue(['headerExample'], 'Add a sample value for {{1}}')
      }
    } else if (v.headerType === 'IMAGE') {
      if (!v.headerAsset) issue(['headerAsset'], 'Choose an image for the header')
    } else if (v.headerType !== 'NONE') {
      issue(['headerType'], 'Video and document headers are coming soon — choose None, Text or Image')
    }

    // body
    const body = v.body.trim()
    if (!body) issue(['body'], 'Message body is required')
    else if (body.length > LIMITS.body) issue(['body'], `Max ${LIMITS.body} characters`)
    const vars = extractPlaceholders(body)
    if (vars.some((n) => !/^\d+$/.test(n))) issue(['body'], 'Use numbered variables like {{1}}, {{2}}')
    else {
      const nums = vars.map(Number).sort((a, b) => a - b)
      if (nums.some((n, i) => n !== i + 1)) issue(['body'], 'Variables must be sequential: {{1}}, {{2}}, {{3}}…')
    }
    if (/^\s*\{\{\s*\w+\s*\}\}/.test(body) || /\{\{\s*\w+\s*\}\}\s*$/.test(body))
      issue(['body'], 'Meta doesn’t allow a variable at the very start or end of the body — add some text around it')
    if (/\}\}\s*\{\{/.test(body)) issue(['body'], 'Separate adjacent variables with some text')
    for (const name of vars) {
      if (!v.bodyExamples[name]?.trim()) issue(['bodyExamples', name], `Sample value for {{${name}}} is required`)
    }

    // footer
    if (v.footer.length > LIMITS.footer) issue(['footer'], `Max ${LIMITS.footer} characters`)
    if (extractPlaceholders(v.footer).length) issue(['footer'], 'Footers can’t contain variables')

    // buttons
    if (v.buttons.length > LIMITS.buttons) issue(['buttons'], `Up to ${LIMITS.buttons} buttons`)
    const count = (t: ButtonKind) => v.buttons.filter((b) => b.type === t).length
    if (count('URL') > LIMITS.urlButtons) issue(['buttons'], 'Up to 2 website buttons')
    if (count('PHONE_NUMBER') > LIMITS.phoneButtons) issue(['buttons'], 'Only 1 call button')
    if (count('COPY_CODE') > 1) issue(['buttons'], 'Only 1 copy-code button')
    v.buttons.forEach((b, i) => {
      if (b.type !== 'COPY_CODE') {
        if (!b.text.trim()) issue(['buttons', i, 'text'], 'Button text is required')
        else if (b.text.length > LIMITS.buttonText) issue(['buttons', i, 'text'], `Max ${LIMITS.buttonText} characters`)
      }
      if (b.type === 'URL') {
        let ok = false
        try {
          const u = new URL(b.url.trim())
          ok = u.protocol === 'https:' || u.protocol === 'http:'
        } catch {
          ok = false
        }
        if (!ok) issue(['buttons', i, 'url'], 'Enter a full URL, e.g. https://example.com/offers')
        else if (b.url.includes('{{')) issue(['buttons', i, 'url'], 'Don’t type variables here — use the “Dynamic” option')
        if (b.urlDynamic && !b.urlExample.trim()) issue(['buttons', i, 'urlExample'], 'Add a sample suffix value')
      }
      if (b.type === 'PHONE_NUMBER') {
        const digits = b.phone.replace(/[^\d]/g, '')
        if (!/^\+?[\d\s()-]{7,20}$/.test(b.phone.trim()) || digits.length < 7 || digits.length > 15)
          issue(['buttons', i, 'phone'], 'International format, e.g. +91 98765 43210')
      }
      if (b.type === 'COPY_CODE') {
        if (!b.code.trim()) issue(['buttons', i, 'code'], 'Sample offer code is required')
        else if (b.code.length > LIMITS.copyCode) issue(['buttons', i, 'code'], `Max ${LIMITS.copyCode} characters`)
        else if (!/^[A-Za-z0-9]+$/.test(b.code)) issue(['buttons', i, 'code'], 'Letters and numbers only')
      }
    })
  })

export type TemplateForm = z.infer<typeof templateFormSchema>

export const DEFAULT_FORM: TemplateForm = {
  name: '',
  category: 'MARKETING',
  language: 'en_US',
  headerType: 'NONE',
  headerText: '',
  headerExample: '',
  headerAsset: null,
  body: '',
  bodyExamples: {},
  footer: '',
  buttons: [],
  authSecurity: true,
  authExpiry: '10',
  authButtonText: 'Copy code',
}

let seq = 0
export function newButton(type: ButtonKind): ButtonDraft {
  return {
    id: `btn-${Date.now().toString(36)}-${seq++}`,
    type,
    text: type === 'QUICK_REPLY' ? '' : type === 'URL' ? 'Visit website' : type === 'PHONE_NUMBER' ? 'Call us' : '',
    url: '',
    urlDynamic: false,
    urlExample: '',
    phone: '',
    code: '',
  }
}

/** Index to insert a new button so quick replies stay grouped (Meta ordering rule). */
export function insertIndexFor(buttons: Pick<ButtonDraft, 'type'>[], type: ButtonKind): number {
  const isQr = type === 'QUICK_REPLY'
  let last = -1
  buttons.forEach((b, i) => {
    if ((b.type === 'QUICK_REPLY') === isQr) last = i
  })
  return last === -1 ? buttons.length : last + 1
}

const sortedVars = (text: string) =>
  extractPlaceholders(text)
    .filter((n) => /^\d+$/.test(n))
    .sort((a, b) => Number(a) - Number(b))

function toButton(b: ButtonDraft): TemplateButton {
  switch (b.type) {
    case 'QUICK_REPLY':
      return { type: 'QUICK_REPLY', text: b.text.trim() }
    case 'URL': {
      const base = b.url.trim()
      if (!b.urlDynamic) return { type: 'URL', text: b.text.trim(), url: base }
      return { type: 'URL', text: b.text.trim(), url: `${base}{{1}}`, example: [`${base}${b.urlExample.trim()}`] }
    }
    case 'PHONE_NUMBER':
      return { type: 'PHONE_NUMBER', text: b.text.trim(), phone_number: `+${b.phone.replace(/[^\d]/g, '')}` }
    case 'COPY_CODE':
      return { type: 'COPY_CODE', example: b.code.trim() }
  }
}

/** Exact Meta `components` payload for POST /message_templates. */
export function buildComponents(v: TemplateForm): TemplateComponent[] {
  if (v.category === 'AUTHENTICATION') {
    const components: TemplateComponent[] = [{ type: 'BODY', add_security_recommendation: v.authSecurity } as TemplateComponent]
    if (v.authExpiry) components.push({ type: 'FOOTER', code_expiration_minutes: Number(v.authExpiry) })
    components.push({ type: 'BUTTONS', buttons: [{ type: 'OTP', otp_type: 'COPY_CODE', text: v.authButtonText.trim() }] })
    return components
  }

  const components: TemplateComponent[] = []
  if (v.headerType === 'TEXT' && v.headerText.trim()) {
    const text = v.headerText.trim()
    const hasVar = extractPlaceholders(text).length > 0
    components.push({ type: 'HEADER', format: 'TEXT', text, ...(hasVar ? { example: { header_text: [v.headerExample.trim()] } } : {}) })
  }
  const body = v.body.trim()
  const vars = sortedVars(body)
  components.push({
    type: 'BODY',
    text: body,
    ...(vars.length ? { example: { body_text: [vars.map((n) => v.bodyExamples[n]?.trim() ?? '')] } } : {}),
  })
  if (v.footer.trim()) components.push({ type: 'FOOTER', text: v.footer.trim() })
  if (v.buttons.length) components.push({ type: 'BUTTONS', buttons: v.buttons.map(toButton) })
  return components
}

/** Components for the live preview (tolerant of incomplete input). */
export function previewComponents(v: TemplateForm): { components: TemplateComponent[]; bodyValues: Record<string, string>; headerValues: string[] } {
  if (v.category === 'AUTHENTICATION') {
    const text = `*{{1}}* is your verification code.${v.authSecurity ? ' For your security, do not share this code.' : ''}`
    const components: TemplateComponent[] = [{ type: 'BODY', text }]
    if (v.authExpiry) components.push({ type: 'FOOTER', text: `This code expires in ${v.authExpiry} minutes.` })
    components.push({ type: 'BUTTONS', buttons: [{ type: 'OTP', text: v.authButtonText || 'Copy code' }] })
    return { components, bodyValues: { '1': '482913' }, headerValues: [] }
  }
  const components: TemplateComponent[] = []
  if (v.headerType === 'TEXT') components.push({ type: 'HEADER', format: 'TEXT', text: v.headerText ?? '' })
  else if (v.headerType && v.headerType !== 'NONE') components.push({ type: 'HEADER', format: v.headerType })
  components.push({ type: 'BODY', text: v.body ?? '' })
  if (v.footer) components.push({ type: 'FOOTER', text: v.footer })
  const buttons = (v.buttons ?? []).filter((b) => !!b?.type)
  if (buttons.length)
    components.push({
      type: 'BUTTONS',
      buttons: buttons.map((b) => ({
        type: b.type,
        text: b.type === 'COPY_CODE' ? 'Copy offer code' : b.text || (b.type === 'QUICK_REPLY' ? 'Quick reply' : 'Button'),
      })),
    })
  const bodyValues: Record<string, string> = {}
  for (const [k, val] of Object.entries(v.bodyExamples ?? {})) if (val?.trim()) bodyValues[k] = val
  return { components, bodyValues, headerValues: v.headerExample?.trim() ? [v.headerExample] : [] }
}

export const CATEGORY_ORDER: TemplateCategory[] = ['MARKETING', 'UTILITY', 'AUTHENTICATION']
