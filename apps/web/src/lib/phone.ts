/**
 * Phone helpers. Storage format everywhere is Meta's `wa_id` format:
 * digits only, international, no '+' — e.g. "919876543210".
 */
import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js'

export const DEFAULT_COUNTRY: CountryCode = 'IN'

export type NormalizeResult = { ok: true; phone: string } | { ok: false; error: string }

/**
 * Normalise any user input ("+91 98765-43210", "098765 43210", "9876543210",
 * "0091 9876543210", "919876543210") to digits-only E.164 without '+'.
 * Numbers without a country code are parsed with `defaultCountry` (IN).
 */
export function normalizePhone(input: string | number | null | undefined, defaultCountry: CountryCode = DEFAULT_COUNTRY): NormalizeResult {
  if (input === null || input === undefined) return { ok: false, error: 'Phone number is required' }
  let raw = String(input).trim()
  if (!raw) return { ok: false, error: 'Phone number is required' }

  // Excel often turns numbers into 9.19876543210E+11
  if (/^\d+(\.\d+)?e\+\d+$/i.test(raw)) {
    const n = Number(raw)
    if (Number.isFinite(n)) raw = BigInt(Math.round(n)).toString()
  }

  raw = raw.replace(/[^\d+]/g, '')
  if (raw.startsWith('00')) raw = `+${raw.slice(2)}`

  const attempts: string[] = []
  if (raw.startsWith('+')) attempts.push(raw)
  else {
    attempts.push(raw) // national format for the default country
    attempts.push(`+${raw}`) // already includes a country code
  }

  for (const candidate of attempts) {
    const parsed = candidate.startsWith('+')
      ? parsePhoneNumberFromString(candidate)
      : parsePhoneNumberFromString(candidate, defaultCountry)
    if (parsed && parsed.isValid()) {
      return { ok: true, phone: parsed.number.replace(/^\+/, '') }
    }
  }

  // Lenient fallback: plausible international digits (DB constraint is 7–15 digits).
  const digits = raw.replace(/\D/g, '')
  if (raw.startsWith('+') && digits.length >= 8 && digits.length <= 15) {
    return { ok: true, phone: digits }
  }
  return { ok: false, error: 'Enter a valid phone number with country code' }
}

/** Convenience: normalised digits or null. */
export function toWaId(input: string | number | null | undefined, defaultCountry: CountryCode = DEFAULT_COUNTRY): string | null {
  const r = normalizePhone(input, defaultCountry)
  return r.ok ? r.phone : null
}

/** True when the value is already in storage format. */
export function isWaId(value: string): boolean {
  return /^[0-9]{7,15}$/.test(value)
}

/**
 * Display formatter: "919876543210" → "+91 98765 43210".
 * Falls back to "+<digits>" when the number can't be parsed.
 */
export function formatPhone(phone: string | null | undefined): string {
  if (!phone) return ''
  const digits = String(phone).replace(/\D/g, '')
  if (!digits) return String(phone)
  const parsed = parsePhoneNumberFromString(`+${digits}`)
  if (parsed) return parsed.formatInternational()
  return `+${digits}`
}

/** `tel:` / `https://wa.me/` links. */
export function waMeLink(phone: string, text?: string) {
  const digits = phone.replace(/\D/g, '')
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`
}
