import type { CountryCode } from 'libphonenumber-js'

import { addTagsToContacts } from '@/lib/contacts'
import { normalizePhone } from '@/lib/phone'
import { supabase } from '@/lib/supabase'
import type { Contact, Json, OptInStatus } from '@/lib/types'

export const MAX_IMPORT_ROWS = 50_000
export const MAX_IMPORT_BYTES = 20 * 1024 * 1024
export const IMPORT_BATCH = 500

export type ColumnTarget = 'phone' | 'name' | 'email' | 'attribute' | 'ignore'
export type ColumnMapping = { target: ColumnTarget; attributeKey: string }

export type ImportOptions = {
  tagIds: string[]
  consent: boolean
  duplicates: 'update' | 'skip'
}

export type NormalizedRow = {
  /** 1-based data row number (header excluded) */
  line: number
  phone: string
  name: string | null
  email: string | null
  attributes: Record<string, string>
}

export type InvalidRow = { line: number; value: string; reason: string; raw: Record<string, string> }

export type Prepared = {
  rows: NormalizedRow[]
  invalid: InvalidRow[]
  /** rows whose phone appeared earlier in the file (merged into the first occurrence) */
  duplicatesInFile: number
}

/** `planLimited`: new contacts not imported because the plan's contact limit was reached. */
export type ImportResult = { created: number; updated: number; skipped: number; invalid: number; failed: number; planLimited: number }

const PHONE_HEADER = /(phone|mobile|whats\s*app|wa\s*number|msisdn|cell|contact\s*no|number|tel)/i
const NAME_HEADER = /^(full\s*name|name|contact\s*name|customer(\s*name)?|first\s*name)$/i
const EMAIL_HEADER = /e-?mail/i

export function slugKey(header: string) {
  return (
    header
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 40) || 'field'
  )
}

/** Guess a mapping for each column from its header (and a sample of values). */
export function autoDetectMapping(fields: string[], sample: Record<string, string>[]): Record<string, ColumnMapping> {
  const out: Record<string, ColumnMapping> = {}
  let phoneTaken = false
  let nameTaken = false
  let emailTaken = false
  const looksLikePhones = (f: string) => {
    const vals = sample.map((r) => r[f] ?? '').filter(Boolean).slice(0, 20)
    return vals.length > 0 && vals.filter((v) => /^[+\d][\d\s().-]{6,}$/.test(v)).length / vals.length > 0.7
  }
  const looksLikeEmails = (f: string) => {
    const vals = sample.map((r) => r[f] ?? '').filter(Boolean).slice(0, 20)
    return vals.length > 0 && vals.filter((v) => /@/.test(v)).length / vals.length > 0.7
  }
  for (const f of fields) {
    let target: ColumnTarget = 'attribute'
    if (!phoneTaken && PHONE_HEADER.test(f) && !EMAIL_HEADER.test(f)) {
      target = 'phone'
      phoneTaken = true
    } else if (!emailTaken && (EMAIL_HEADER.test(f) || looksLikeEmails(f))) {
      target = 'email'
      emailTaken = true
    } else if (!nameTaken && NAME_HEADER.test(f)) {
      target = 'name'
      nameTaken = true
    }
    out[f] = { target, attributeKey: slugKey(f) }
  }
  if (!phoneTaken) {
    const guess = fields.find((f) => out[f]?.target === 'attribute' && looksLikePhones(f))
    if (guess) out[guess] = { target: 'phone', attributeKey: slugKey(guess) }
  }
  // Combine "first name" + "last name" isn't automatic; a lone "last name" stays an attribute.
  return out
}

/** Validate + normalise all rows; dedupe by phone (later rows fill blanks of earlier ones). */
export function prepareRows(rows: Record<string, string>[], mapping: Record<string, ColumnMapping>, country: CountryCode): Prepared {
  const entries = Object.entries(mapping)
  const phoneCol = entries.find(([, m]) => m.target === 'phone')?.[0]
  const nameCol = entries.find(([, m]) => m.target === 'name')?.[0]
  const emailCol = entries.find(([, m]) => m.target === 'email')?.[0]
  const attrCols = entries.filter(([, m]) => m.target === 'attribute' && m.attributeKey.trim())

  const byPhone = new Map<string, NormalizedRow>()
  const invalid: InvalidRow[] = []
  let duplicatesInFile = 0

  rows.forEach((raw, i) => {
    const line = i + 1
    const value = phoneCol ? (raw[phoneCol] ?? '').trim() : ''
    const r = normalizePhone(value, country)
    if (!r.ok) {
      invalid.push({ line, value, reason: value ? r.error : 'Missing phone number', raw })
      return
    }
    const email = emailCol ? (raw[emailCol] ?? '').trim() : ''
    const attributes: Record<string, string> = {}
    for (const [col, m] of attrCols) {
      const v = (raw[col] ?? '').trim()
      if (v) attributes[slugKey(m.attributeKey)] = v
    }
    const row: NormalizedRow = {
      line,
      phone: r.phone,
      name: nameCol ? (raw[nameCol] ?? '').trim().slice(0, 120) || null : null,
      email: email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email.slice(0, 254) : null,
      attributes,
    }
    const prev = byPhone.get(r.phone)
    if (prev) {
      duplicatesInFile++
      prev.name = prev.name ?? row.name
      prev.email = prev.email ?? row.email
      prev.attributes = { ...row.attributes, ...prev.attributes }
    } else byPhone.set(r.phone, row)
  })

  return { rows: [...byPhone.values()], invalid, duplicatesInFile }
}

type ExistingContact = Pick<Contact, 'id' | 'phone' | 'name' | 'email' | 'attributes' | 'opt_in_status' | 'opted_in_at'>

/**
 * Import prepared rows in batches of 500:
 *  1. look up existing contacts for the batch's phones,
 *  2. upsert (new rows inserted; existing merged — never overriding an opt-out — or skipped),
 *  3. tag every imported contact.
 */
export async function runImport(
  ws: string,
  prepared: Prepared,
  options: ImportOptions,
  {
    onProgress,
    signal,
    maxNewContacts = null,
  }: { onProgress: (done: number, result: ImportResult) => void; signal: AbortSignal; maxNewContacts?: number | null },
): Promise<ImportResult> {
  const result: ImportResult = {
    created: 0,
    updated: 0,
    skipped: prepared.duplicatesInFile,
    invalid: prepared.invalid.length,
    failed: 0,
    planLimited: 0,
  }
  let slots = maxNewContacts // remaining new-contact slots (null = unlimited)
  const status: OptInStatus = options.consent ? 'opted_in' : 'pending'
  const now = new Date().toISOString()
  let done = 0

  for (let i = 0; i < prepared.rows.length; i += IMPORT_BATCH) {
    if (signal.aborted) break
    const batch = prepared.rows.slice(i, i + IMPORT_BATCH)
    const phones = batch.map((r) => r.phone)

    const { data: existingRows, error: lookupError } = await supabase
      .from('contacts')
      .select('id, phone, name, email, attributes, opt_in_status, opted_in_at')
      .eq('workspace_id', ws)
      .in('phone', phones)
    if (lookupError) throw lookupError
    const existing = new Map((existingRows as ExistingContact[]).map((c) => [c.phone, c]))

    const payload: Partial<Contact>[] = []
    for (const r of batch) {
      const ex = existing.get(r.phone)
      if (ex) {
        if (options.duplicates === 'skip') {
          result.skipped++
          continue
        }
        const keepStatus = ex.opt_in_status === 'opted_out' || (ex.opt_in_status === 'opted_in' && status === 'pending')
        payload.push({
          workspace_id: ws,
          phone: r.phone,
          name: r.name ?? ex.name,
          email: r.email ?? ex.email,
          attributes: { ...(ex.attributes ?? {}), ...r.attributes } as Record<string, Json>,
          opt_in_status: keepStatus ? ex.opt_in_status : status,
          opted_in_at: !keepStatus && status === 'opted_in' ? (ex.opted_in_at ?? now) : ex.opted_in_at,
        })
      } else {
        if (slots !== null) {
          if (slots <= 0) {
            result.planLimited++
            continue
          }
          slots--
        }
        payload.push({
          workspace_id: ws,
          phone: r.phone,
          name: r.name,
          email: r.email,
          attributes: r.attributes,
          opt_in_status: status,
          opted_in_at: status === 'opted_in' ? now : null,
          source: 'import',
        })
      }
    }

    if (payload.length) {
      // Rows in one upsert must share columns: new rows carry `source`, existing ones keep theirs.
      const inserts = payload.filter((p) => p.source === 'import')
      const updates = payload.filter((p) => p.source !== 'import')
      const ids: string[] = []
      for (const [rows, isInsert] of [
        [inserts, true],
        [updates, false],
      ] as const) {
        if (!rows.length) continue
        const { data, error } = await supabase
          .from('contacts')
          .upsert(rows as (Partial<Contact> & { workspace_id: string; phone: string })[], {
            onConflict: 'workspace_id,phone',
            ignoreDuplicates: isInsert,
          })
          .select('id, phone')
        if (error) {
          result.failed += rows.length
          continue
        }
        ids.push(...(data ?? []).map((d) => d.id))
        if (isInsert) {
          result.created += data?.length ?? 0
          // inserted concurrently by someone else → treated as skipped
          result.skipped += rows.length - (data?.length ?? 0)
        } else result.updated += data?.length ?? 0
      }
      if (options.tagIds.length && ids.length) {
        try {
          await addTagsToContacts(ws, ids, options.tagIds)
        } catch {
          /* tagging is best-effort; contacts were imported */
        }
      }
    }

    done += batch.length
    onProgress(done, { ...result })
    // Yield to keep the UI responsive.
    await new Promise((r) => setTimeout(r, 0))
  }
  return result
}

/** Client-generated sample file for the empty state / upload step. */
export function sampleCsv(): string {
  return [
    'phone,name,email,city,plan',
    '+91 98765 43210,Priya Sharma,priya@example.com,Pune,Gold',
    '+91 91234 56789,Rahul Verma,rahul@example.com,Mumbai,Silver',
    '+1 415 555 0134,Alex Chen,alex@example.com,San Francisco,Gold',
    '+44 7700 900123,Sam Taylor,,London,Free',
  ].join('\r\n')
}
