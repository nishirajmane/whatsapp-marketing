import { z } from 'zod'

import type { AutoKey, T } from '@/lib/i18n/automations'
import { AUTOMATION_MAX_STEPS, type Automation, type AutomationInput, type AutomationMatchType, type AutomationStep, type AutomationStepType, type VariableMapping } from '@/lib/types'

export const MAX_TEXT = 4096
export const MAX_WAIT_MINUTES = 43_200 // 30 days
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/

/** Zod messages are i18n keys; the builder translates them with `t()`. */
const stepSchema = z.discriminatedUnion('type', [
  z.object({
    key: z.string(),
    type: z.literal('text'),
    text: z
      .string()
      .refine((s) => s.trim().length > 0, 'errMessage')
      .max(MAX_TEXT, 'errTooLong'),
  }),
  z.object({
    key: z.string(),
    type: z.literal('template'),
    template_id: z.string().min(1, 'errTemplate'),
    variables: z.custom<VariableMapping>(() => true),
  }),
  z.object({
    key: z.string(),
    type: z.literal('wait'),
    minutes: z.number({ error: 'errWaitNumber' }).int('errWait').min(1, 'errWait').max(MAX_WAIT_MINUTES, 'errWait'),
  }),
  z.object({
    key: z.string(),
    type: z.literal('tag'),
    tag_id: z.string().min(1, 'errTag'),
    op: z.enum(['add', 'remove']),
  }),
  z.object({ key: z.string(), type: z.literal('stop') }),
])

export const formSchema = z
  .object({
    name: z.string().refine((s) => s.trim().length > 0, 'errName').max(80, 'errName'),
    trigger_type: z.enum(['welcome', 'keyword', 'tag_added']),
    keywords: z.array(z.string()).max(30, 'errKeywords'),
    match_type: z.enum(['exact', 'contains', 'starts_with']),
    trigger_tag_id: z.string().nullable(),
    steps: z.array(stepSchema).min(1, 'errSteps').max(AUTOMATION_MAX_STEPS, 'errTooManySteps'),
    cooldown_hours: z.number({ error: 'errCooldown' }).int('errCooldown').min(0, 'errCooldown').max(720, 'errCooldown'),
    bh_enabled: z.boolean(),
    bh_days: z.array(z.number().int().min(1).max(7)),
    bh_start: z.string().regex(TIME, 'errEnd'),
    bh_end: z.string().regex(TIME, 'errEnd'),
    is_active: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.trigger_type === 'keyword' && v.keywords.length === 0) {
      ctx.addIssue({ code: 'custom', path: ['keywords'], message: 'errKeywords' })
    }
    if (v.trigger_type === 'tag_added' && !v.trigger_tag_id) {
      ctx.addIssue({ code: 'custom', path: ['trigger_tag_id'], message: 'errTagTrigger' })
    }
    if (v.bh_enabled) {
      if (v.bh_days.length === 0) ctx.addIssue({ code: 'custom', path: ['bh_days'], message: 'errDays' })
      if (TIME.test(v.bh_start) && TIME.test(v.bh_end) && v.bh_end <= v.bh_start) {
        ctx.addIssue({ code: 'custom', path: ['bh_end'], message: 'errEnd' })
      }
    }
  })

export type FormValues = z.infer<typeof formSchema>
export type FormStep = FormValues['steps'][number]

/** Translate a zod message (an i18n key) for display. */
export function errorText(t: T, message: string | undefined): string {
  return message && message in dictKeys ? t(message as AutoKey) : t('errGeneric')
}
const dictKeys: Record<string, true> = Object.fromEntries(
  ['errName', 'errKeywords', 'errTagTrigger', 'errSteps', 'errMessage', 'errTooLong', 'errTemplate', 'errWait', 'errWaitNumber', 'errTag', 'errDays', 'errEnd', 'errCooldown', 'errTooManySteps'].map((k) => [k, true]),
)

export const UNIT_MINUTES = { minutes: 1, hours: 60, days: 1440 } as const
export type WaitUnit = keyof typeof UNIT_MINUTES

export const MATCH_KEYS: Record<AutomationMatchType, { label: AutoKey; help: AutoKey; short: AutoKey }> = {
  exact: { label: 'matchExact', help: 'matchExactHelp', short: 'mExact' },
  contains: { label: 'matchContains', help: 'matchContainsHelp', short: 'mContains' },
  starts_with: { label: 'matchStarts', help: 'matchStartsHelp', short: 'mStarts' },
}

export const keywordTransform = (s: string) => s.trim().replace(/\s+/g, ' ').toUpperCase().slice(0, 60)

export function newStepKey() {
  return globalThis.crypto.randomUUID()
}

/** Largest unit that divides the minutes exactly (1440 → 1 day, 90 → 90 minutes). */
export function splitWait(minutes: number): { amount: number; unit: WaitUnit } {
  if (minutes > 0 && minutes % UNIT_MINUTES.days === 0) return { amount: minutes / UNIT_MINUTES.days, unit: 'days' }
  if (minutes > 0 && minutes % UNIT_MINUTES.hours === 0) return { amount: minutes / UNIT_MINUTES.hours, unit: 'hours' }
  return { amount: minutes, unit: 'minutes' }
}

const UNIT_KEY: Record<WaitUnit, [AutoKey, AutoKey]> = {
  minutes: ['unitMinute', 'unitMinutes'],
  hours: ['unitHour', 'unitHours'],
  days: ['unitDay', 'unitDays'],
}

/** "1 day" / "2 hours" in the current language. */
export function waitLabel(t: T, minutes: number): string {
  const { amount, unit } = splitWait(minutes)
  const [one, many] = UNIT_KEY[unit]
  return `${amount} ${t(amount === 1 ? one : many)}`
}

export function blankStep(type: AutomationStepType): FormStep {
  const key = newStepKey()
  switch (type) {
    case 'text':
      return { key, type, text: '' }
    case 'template':
      return { key, type, template_id: '', variables: {} }
    case 'wait':
      return { key, type, minutes: 60 }
    case 'tag':
      return { key, type, tag_id: '', op: 'add' }
    case 'stop':
      return { key, type }
  }
}

export type StarterId = 'welcome-price' | 'abandoned-enquiry'
export type Starter = { id: StarterId; titleKey: AutoKey; descKey: AutoKey; name: string; values: Partial<FormValues> }

type DistOmit<T, K extends string> = T extends unknown ? Omit<T, K> : never
const withKeys = (steps: DistOmit<FormStep, 'key'>[]): FormStep[] => steps.map((s) => ({ ...s, key: newStepKey() }) as FormStep)

// Message bodies are Hinglish on purpose: they are what the shop's customers read.
export const STARTERS: Starter[] = [
  {
    id: 'welcome-price',
    titleKey: 'starterWelcomeTitle',
    descKey: 'starterWelcomeDesc',
    name: 'Swagat aur price list',
    values: {
      trigger_type: 'welcome',
      steps: withKeys([
        {
          type: 'text',
          text: 'Namaste! 🙏 Dukaan mein aapka swagat hai.\n\n*Price list*:\n• Starter: ₹499/month\n• Growth: ₹1,499/month\n• Pro: ₹3,999/month\n\nPlan ka naam likhiye, hum aapko setup karenge.',
        },
        { type: 'wait', minutes: 1440 },
        {
          type: 'text',
          text: 'Namaste! Aapne plans dekhe? Plan ka naam likhiye, hum aapki madad karenge.',
        },
      ]),
    },
  },
  {
    id: 'abandoned-enquiry',
    titleKey: 'starterEnquiryTitle',
    descKey: 'starterEnquiryDesc',
    name: 'Enquiry ka follow-up',
    values: {
      trigger_type: 'keyword',
      keywords: ['PRICE', 'ORDER', 'STATUS'],
      match_type: 'contains',
      steps: withKeys([
        {
          type: 'text',
          text: 'Dhanyavaad! Hum jaldi aapko jawab denge. Aapko kya chahiye, ek line mein likhiye.',
        },
        { type: 'wait', minutes: 120 },
        { type: 'template', template_id: '', variables: {} },
      ]),
    },
  },
]

export function blankFormValues(overrides: Partial<FormValues> = {}): FormValues {
  return {
    name: '',
    trigger_type: 'keyword',
    keywords: [],
    match_type: 'contains',
    trigger_tag_id: null,
    steps: [blankStep('text')],
    cooldown_hours: 24,
    bh_enabled: false,
    bh_days: [1, 2, 3, 4, 5],
    bh_start: '09:00',
    bh_end: '18:00',
    is_active: true,
    ...overrides,
  }
}

export function toFormValues(a: Automation): FormValues {
  const bh = a.business_hours
  return {
    name: a.name,
    trigger_type: a.trigger_type,
    keywords: a.keywords ?? [],
    match_type: a.match_type,
    trigger_tag_id: a.trigger_tag_id,
    steps: (a.steps ?? []).map((s) => ({ ...s, key: newStepKey() }) as FormStep),
    cooldown_hours: a.cooldown_hours ?? 24,
    bh_enabled: !!bh,
    bh_days: bh?.days ?? [1, 2, 3, 4, 5],
    bh_start: bh?.start ?? '09:00',
    bh_end: bh?.end ?? '18:00',
    is_active: a.is_active,
  }
}

/** Strips React keys and builds the API body. `priority` is kept from the stored row (not editable here). */
export function toPayload(v: FormValues, priority: number): AutomationInput {
  const steps: AutomationStep[] = v.steps.map((s) => {
    const { key: _key, ...rest } = s
    return rest as AutomationStep
  })
  return {
    name: v.name.trim(),
    trigger_type: v.trigger_type,
    keywords: v.trigger_type === 'keyword' ? v.keywords : [],
    match_type: v.match_type,
    trigger_tag_id: v.trigger_type === 'tag_added' ? v.trigger_tag_id : null,
    steps,
    cooldown_hours: v.cooldown_hours,
    business_hours: v.bh_enabled ? { days: [...v.bh_days].sort((a, b) => a - b), start: v.bh_start, end: v.bh_end } : null,
    is_active: v.is_active,
    priority,
  }
}

/** Indexes of text steps that would fall after the 24-hour window (waits before them add up from the trigger). */
export function stepsOutsideWindow(steps: FormStep[]): Set<number> {
  const out = new Set<number>()
  let elapsed = 0
  steps.forEach((s, i) => {
    if (s.type === 'wait') elapsed += s.minutes
    if (s.type === 'text' && elapsed >= 1440) out.add(i)
  })
  return out
}

export function describeStep(t: T, s: FormStep | AutomationStep, tagName: (id: string) => string | undefined): string {
  switch (s.type) {
    case 'text':
      return t('stepMessage')
    case 'template':
      return t('stepApproved')
    case 'wait':
      return t('waitShow', { x: waitLabel(t, s.minutes) })
    case 'tag':
      return `${s.op === 'add' ? t('tagAdd') : t('tagRemove')} ${tagName(s.tag_id) ?? ''}`.trim()
    case 'stop':
      return t('stepStop')
  }
}

/** One plain sentence describing the whole flow, in the current language. */
export function summarize(
  t: T,
  v: Pick<FormValues, 'trigger_type' | 'keywords' | 'match_type' | 'trigger_tag_id' | 'steps'>,
  tagName: (id: string) => string | undefined,
): string {
  let when: string
  if (v.trigger_type === 'welcome') when = t('sumWelcome')
  else if (v.trigger_type === 'tag_added') {
    const name = v.trigger_tag_id ? tagName(v.trigger_tag_id) : undefined
    when = t('sumTag', { tag: name ?? '…' })
  } else {
    const kw = v.keywords.length ? v.keywords.slice(0, 3).join(' / ') + (v.keywords.length > 3 ? ' …' : '') : '…'
    when = t('sumKeyword', { words: kw, match: t(MATCH_KEYS[v.match_type].short) })
  }
  const steps = v.steps.length ? v.steps.map((s) => describeStep(t, s, tagName)).join(t('sumThen')) : t('sumNone')
  return `${when}${t('sumThen')}${steps}${t('sumEnd')}`
}
