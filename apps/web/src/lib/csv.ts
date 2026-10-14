/**
 * CSV helpers (papaparse). Generation is client-side; downloads are triggered
 * with a temporary object URL.
 */
import Papa from 'papaparse'

export type CsvRow = Record<string, string | number | boolean | null | undefined>

/** Rows → CSV text (header row from `columns`, or the union of row keys). */
export function toCsv(rows: CsvRow[], columns?: string[]): string {
  const cols = columns ?? Array.from(rows.reduce((set, r) => (Object.keys(r).forEach((k) => set.add(k)), set), new Set<string>()))
  return Papa.unparse(
    { fields: cols, data: rows.map((r) => cols.map((c) => (r[c] === null || r[c] === undefined ? '' : r[c]))) },
    { newline: '\r\n' },
  )
}

/** Trigger a browser download for a Blob. */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1_000)
}

/** Download CSV text (UTF-8 with BOM so Excel opens non-ASCII names correctly). */
export function downloadCsv(csv: string, filename: string) {
  downloadBlob(new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' }), filename.endsWith('.csv') ? filename : `${filename}.csv`)
}

/** "contacts-2026-10-14.csv" */
export function datedFilename(base: string, ext = 'csv') {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${base}-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.${ext}`
}

export type ParsedCsv = { fields: string[]; rows: Record<string, string>[]; errors: string[] }

/** Parse a CSV file with a header row. Empty lines are skipped; values are trimmed. */
export function parseCsvFile(file: File, { maxRows }: { maxRows?: number } = {}): Promise<ParsedCsv> {
  return new Promise((resolve, reject) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: 'greedy',
      preview: maxRows ? maxRows + 1 : 0,
      transformHeader: (h, i) => h.replace(/^﻿/, '').trim() || `Column ${i + 1}`,
      transform: (v) => (typeof v === 'string' ? v.trim() : v),
      complete: (res) => {
        const errors = res.errors
          .filter((e) => e.code !== 'UndetectableDelimiter' && e.code !== 'TooFewFields' && e.code !== 'TooManyFields')
          .slice(0, 5)
          .map((e) => (e.row !== undefined ? `Row ${e.row + 2}: ${e.message}` : e.message))
        resolve({ fields: (res.meta.fields ?? []).filter(Boolean), rows: res.data, errors })
      },
      error: (err) => reject(err),
    })
  })
}
