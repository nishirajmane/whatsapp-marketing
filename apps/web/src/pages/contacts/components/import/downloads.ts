import { downloadCsv, toCsv } from '@/lib/csv'
import { sampleCsv, type InvalidRow } from './importLogic'

export function downloadSample() {
  downloadCsv(sampleCsv(), 'kynzora-contacts-sample.csv')
}

export function downloadInvalid(rows: InvalidRow[]) {
  const fields = Array.from(rows.reduce((s, r) => (Object.keys(r.raw).forEach((k) => s.add(k)), s), new Set<string>()))
  const data = rows.map((r) => ({ row: r.line + 1, error: r.reason, ...r.raw }))
  downloadCsv(toCsv(data, ['row', 'error', ...fields]), 'contacts-import-invalid-rows.csv')
}
