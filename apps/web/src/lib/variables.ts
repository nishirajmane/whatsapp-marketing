/**
 * Resolve a VariableMapping against a contact for previews.
 * Mirrors the API rules exactly:
 *   field     → contact.name | contact.phone | contact.email
 *   attribute → contact.attributes[key]
 *   static    → binding.value
 *   empty     → binding.fallback → '-'
 */
import { formatPhone } from './phone'
import type { ButtonVariableBinding, Contact, VariableBinding, VariableMapping } from './types'

export type PreviewContact = Pick<Contact, 'name' | 'phone' | 'email'> & {
  attributes?: Contact['attributes'] | null
}

/** Sample contact used when no real contact is selected. */
export const SAMPLE_CONTACT: PreviewContact = {
  name: 'Priya Sharma',
  phone: '919876543210',
  email: 'priya@example.com',
  attributes: { city: 'Pune', plan: 'Gold', order_id: 'KR-10428' },
}

function stringify(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  try {
    return JSON.stringify(value)
  } catch {
    return ''
  }
}

/** Resolve one binding. Returns '-' as the final fallback (never empty). */
export function resolveBinding(
  binding: Pick<VariableBinding, 'source' | 'key' | 'value' | 'fallback'> | null | undefined,
  contact: PreviewContact | null | undefined,
  { prettyPhone = false }: { prettyPhone?: boolean } = {},
): string {
  if (!binding) return '-'
  let value = ''
  switch (binding.source) {
    case 'field': {
      const key = (binding.key ?? 'name') as 'name' | 'phone' | 'email'
      if (key === 'phone') value = contact?.phone ? (prettyPhone ? formatPhone(contact.phone) : contact.phone) : ''
      else if (key === 'email') value = stringify(contact?.email)
      else value = stringify(contact?.name)
      break
    }
    case 'attribute':
      value = binding.key ? stringify(contact?.attributes?.[binding.key]) : ''
      break
    case 'static':
      value = stringify(binding.value)
      break
  }
  if (value) return value
  const fallback = stringify(binding.fallback)
  return fallback || '-'
}

export type ResolvedVariables = {
  body: string[]
  header: string[]
  buttons: { index: number; value: string }[]
  headerMedia: VariableMapping['headerMedia'] | null
}

/** Resolve a whole mapping (arrays line up with placeholder order). */
export function resolveVariables(
  mapping: VariableMapping | null | undefined,
  contact: PreviewContact | null | undefined,
  opts?: { prettyPhone?: boolean },
): ResolvedVariables {
  return {
    body: (mapping?.body ?? []).map((b) => resolveBinding(b, contact, opts)),
    header: (mapping?.header ?? []).map((b) => resolveBinding(b, contact, opts)),
    buttons: (mapping?.buttons ?? []).map((b: ButtonVariableBinding) => ({ index: b.index, value: resolveBinding(b, contact, opts) })),
    headerMedia: mapping?.headerMedia ?? null,
  }
}

/** Build an empty mapping sized to the template's placeholders. */
export function emptyMapping(counts: { body: number; header: number }): VariableMapping {
  const blank = (): VariableBinding => ({ source: 'field', key: 'name', value: '', fallback: '' })
  return {
    body: Array.from({ length: counts.body }, blank),
    header: Array.from({ length: counts.header }, blank),
    buttons: [],
  }
}

/** Human label for a binding ("Contact name", "Attribute: city", "\"promo\""). */
export function describeBinding(binding: VariableBinding | null | undefined): string {
  if (!binding) return 'Not set'
  if (binding.source === 'field') {
    return { name: 'Contact name', phone: 'Phone number', email: 'Email' }[(binding.key ?? 'name') as 'name' | 'phone' | 'email'] ?? 'Field'
  }
  if (binding.source === 'attribute') return binding.key ? `Attribute: ${binding.key}` : 'Attribute'
  return binding.value ? `"${binding.value}"` : 'Static text'
}
