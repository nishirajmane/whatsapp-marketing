/**
 * Campaign wizard state, (de)serialisation to the `campaigns` row and per-step validation.
 */
import { parseTemplateComponents, templatePlaceholders } from '@/lib/templates'
import type { Audience, Campaign, Template, VariableBinding, VariableMapping } from '@/lib/types'
import { SAMPLE_CONTACT, type PreviewContact } from '@/lib/variables'
import { DEFAULT_AUDIENCE, normalizeAudience, utcToZoned, zonedToUtc } from '../campaignUtils'
import type { DraftPayload, SampleContact } from '../useCampaigns'

/** Preview-contact picker value for the built-in sample contact. */
export const SAMPLE_ID = '__sample__'

export function previewContactFor(id: string, samples: SampleContact[] | undefined): PreviewContact {
  if (id === SAMPLE_ID) return SAMPLE_CONTACT
  return samples?.find((c) => c.id === id) ?? SAMPLE_CONTACT
}

export const STEPS = [
  { key: 'details', label: 'Details', description: 'Name your campaign' },
  { key: 'template', label: 'Template', description: 'Message & variables' },
  { key: 'audience', label: 'Audience', description: 'Who receives it' },
  { key: 'schedule', label: 'Schedule', description: 'When to send' },
  { key: 'review', label: 'Review', description: 'Test & launch' },
] as const
export type StepKey = (typeof STEPS)[number]['key']
export const isStepKey = (v: string | null): v is StepKey => STEPS.some((s) => s.key === v)

export type ScheduleState = { mode: 'now' | 'later'; date: string; time: string }

export type WizardState = {
  name: string
  description: string
  templateId: string | null
  variables: VariableMapping
  audience: Audience
  schedule: ScheduleState
}

export const MIN_LEAD_MS = 5 * 60_000

export function defaultSchedule(timeZone: string): ScheduleState {
  // Default suggestion: next full hour at least 1h from now.
  const d = new Date(Date.now() + 60 * 60_000)
  d.setMinutes(0, 0, 0)
  d.setHours(d.getHours() + 1)
  const z = utcToZoned(d, timeZone)
  return { mode: 'now', date: z.date, time: z.time }
}

export function initialState(timeZone: string, templateId: string | null = null): WizardState {
  return { name: '', description: '', templateId, variables: {}, audience: { ...DEFAULT_AUDIENCE }, schedule: defaultSchedule(timeZone) }
}

export function stateFromCampaign(c: Campaign, timeZone: string): WizardState {
  const schedule = c.scheduled_at
    ? { mode: 'later' as const, ...utcToZoned(new Date(c.scheduled_at), timeZone) }
    : defaultSchedule(timeZone)
  return {
    name: c.name,
    description: c.description ?? '',
    templateId: c.template_id,
    variables: c.variables ?? {},
    audience: normalizeAudience(c.audience),
    schedule,
  }
}

export function scheduledAtIso(s: ScheduleState, timeZone: string): string | null {
  if (s.mode !== 'later') return null
  return zonedToUtc(s.date, s.time, timeZone)?.toISOString() ?? null
}

export function toPayload(s: WizardState, timeZone: string): DraftPayload {
  return {
    name: s.name.trim() || 'Untitled campaign',
    description: s.description.trim() || null,
    template_id: s.templateId,
    audience: s.audience,
    variables: s.variables,
    scheduled_at: scheduledAtIso(s.schedule, timeZone),
  }
}

// ───────────────────────── mapping ─────────────────────────

const defaultBinding = (i: number): VariableBinding =>
  i === 0 ? { source: 'field', key: 'name', value: '', fallback: 'there' } : { source: 'static', key: '', value: '', fallback: '' }

function copyCodeExample(example: string[] | string | undefined) {
  if (!example) return ''
  return Array.isArray(example) ? (example[0] ?? '') : example
}

/** Mapping sized to the template's placeholders, keeping compatible previous values. */
export function initMapping(template: Template, prev?: VariableMapping): VariableMapping {
  const p = templatePlaceholders(template.components)
  const header = parseTemplateComponents(template.components).header
  const mapping: VariableMapping = {
    body: p.body.map((_, i) => prev?.body?.[i] ?? defaultBinding(i)),
    header: p.header.map((_, i) => prev?.header?.[i] ?? defaultBinding(i)),
    buttons: p.buttons.map(({ index, button }) => {
      const old = prev?.buttons?.find((b) => b.index === index)
      return old ?? { index, source: 'static', value: button.type === 'COPY_CODE' ? copyCodeExample(button.example) : '' }
    }),
  }
  if (p.headerNeedsMedia && header) {
    const type = header.format.toLowerCase() as 'image' | 'video' | 'document'
    mapping.headerMedia = { type, url: prev?.headerMedia?.type === type ? prev.headerMedia.url : '', ...(prev?.headerMedia?.filename ? { filename: prev.headerMedia.filename } : {}) }
  }
  return mapping
}

function bindingIssue(b: VariableBinding | undefined, label: string): string | null {
  if (!b) return `Map ${label}`
  if (b.source === 'field' && !b.key) return `Choose a contact field for ${label}`
  if (b.source === 'attribute' && !b.key?.trim()) return `Enter an attribute key for ${label}`
  if (b.source === 'static' && !b.value?.trim()) return `Enter text for ${label}`
  return null
}

export function isHttpsUrl(v: string | undefined | null) {
  if (!v) return false
  try {
    return new URL(v.trim()).protocol === 'https:'
  } catch {
    return false
  }
}

export function mappingIssues(template: Template | null | undefined, m: VariableMapping): string[] {
  if (!template) return ['Choose a template']
  const issues: string[] = []
  const p = templatePlaceholders(template.components)
  p.header.forEach((name, i) => {
    const x = bindingIssue(m.header?.[i], `header {{${name}}}`)
    if (x) issues.push(x)
  })
  p.body.forEach((name, i) => {
    const x = bindingIssue(m.body?.[i], `{{${name}}}`)
    if (x) issues.push(x)
  })
  for (const { index, button } of p.buttons) {
    const b = m.buttons?.find((x) => x.index === index)
    if (!b?.value?.trim()) issues.push(button.type === 'COPY_CODE' ? 'Enter the offer code for the copy-code button' : `Enter the URL value for “${button.text ?? 'website'}” button`)
  }
  if (p.headerNeedsMedia && !isHttpsUrl(m.headerMedia?.url)) {
    const format = parseTemplateComponents(template.components).header?.format
    issues.push(format === 'IMAGE' ? 'Choose a header image' : 'Add a public https:// URL for the header media')
  }
  return issues
}

export function scheduleIssue(s: ScheduleState, timeZone: string): string | null {
  if (s.mode === 'now') return null
  const d = zonedToUtc(s.date, s.time, timeZone)
  if (!d) return 'Pick a date and time'
  if (d.getTime() < Date.now() + MIN_LEAD_MS) return 'Schedule at least 5 minutes in the future'
  return null
}

export type StepContext = { template: Template | null | undefined; timeZone: string; audienceCount: number | undefined }

/** Blocking problems for a step (empty = can continue). */
export function stepIssues(step: StepKey, s: WizardState, ctx: StepContext): string[] {
  switch (step) {
    case 'details':
      if (!s.name.trim()) return ['Give your campaign a name']
      if (s.name.trim().length > 120) return ['Name must be 120 characters or fewer']
      if (s.description.length > 500) return ['Description must be 500 characters or fewer']
      return []
    case 'template': {
      if (!s.templateId || !ctx.template) return ['Choose an approved template']
      const issues = mappingIssues(ctx.template, s.variables)
      if (ctx.template.status !== 'APPROVED') issues.unshift('This template is not approved — pick another one')
      return issues
    }
    case 'audience':
      if (s.audience.type === 'tags' && s.audience.tag_ids.length === 0) return ['Select at least one tag']
      return []
    case 'schedule': {
      const x = scheduleIssue(s.schedule, ctx.timeZone)
      return x ? [x] : []
    }
    case 'review':
      return []
  }
}
