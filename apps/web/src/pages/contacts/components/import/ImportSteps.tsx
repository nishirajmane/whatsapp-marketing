import { useRef, useState, type DragEvent } from 'react'
import type { CountryCode } from 'libphonenumber-js'
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, ShieldCheck, Upload, UserCheck, UserPlus, UserX, X } from 'lucide-react'

import { TagBadge } from '@/components/shared/TagBadge'
import { TagMultiSelect } from '@/components/shared/TagPicker'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { useTags } from '@/hooks/useTags'
import { formatBytes, formatNumber } from '@/lib/format'
import { formatPhone } from '@/lib/phone'
import { cn } from '@/lib/utils'
import { CountrySelect } from '../CountrySelect'
import { downloadInvalid, downloadSample } from './downloads'
import { MAX_IMPORT_ROWS, type ColumnMapping, type ColumnTarget, type ImportOptions, type ImportResult, type InvalidRow, type Prepared } from './importLogic'

// ───────────────────────── 1. upload ─────────────────────────

export function UploadStep({
  file,
  rowCount,
  columnCount,
  parsing,
  error,
  onFile,
  onClear,
}: {
  file: File | null
  rowCount: number
  columnCount: number
  parsing: boolean
  error: string | null
  onFile: (f: File) => void
  onClear: () => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [drag, setDrag] = useState(false)

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDrag(false)
    const f = e.dataTransfer.files?.[0]
    if (f) onFile(f)
  }

  return (
    <div className="space-y-4">
      {file && !error ? (
        <div className="flex items-center gap-3 rounded-xl border bg-muted/30 p-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-muted text-primary-ink">
            {parsing ? <Spinner /> : <FileSpreadsheet className="size-5" aria-hidden />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{file.name}</p>
            <p className="font-numeric text-xs text-muted-foreground">
              {parsing ? 'Reading file…' : `${formatNumber(rowCount)} rows · ${columnCount} columns · ${formatBytes(file.size)}`}
            </p>
          </div>
          <Button variant="ghost" size="icon-sm" onClick={onClear} aria-label="Remove file" disabled={parsing}>
            <X />
          </Button>
        </div>
      ) : (
        <label
          onDragOver={(e) => {
            e.preventDefault()
            setDrag(true)
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={onDrop}
          className={cn(
            'relative flex cursor-pointer flex-col items-center justify-center gap-3 overflow-hidden rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors focus-within:ring-3 focus-within:ring-ring/50',
            drag ? 'border-primary bg-muted' : 'border-border bg-card/50 hover:border-primary/50 hover:bg-accent/40',
          )}
        >
          <span aria-hidden className="pointer-events-none absolute inset-0 bg-dots opacity-40 [mask-image:radial-gradient(ellipse_at_center,black_10%,transparent_70%)]" />
          <span className="relative flex size-12 items-center justify-center rounded-2xl border bg-background text-primary-ink shadow-sm">
            <Upload className="size-5" aria-hidden />
          </span>
          <span className="relative space-y-1">
            <span className="block text-sm font-semibold">Drop your CSV here, or click to browse</span>
            <span className="block text-xs text-muted-foreground">Up to {formatNumber(MAX_IMPORT_ROWS)} rows · first row must contain column names</span>
          </span>
          <input
            ref={inputRef}
            type="file"
            accept=".csv,text/csv,application/vnd.ms-excel"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) onFile(f)
              e.target.value = ''
            }}
          />
        </label>
      )}
      {error ? (
        <p role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/6 px-3 py-2 text-sm text-destructive">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
        </p>
      ) : null}
      <div className="flex flex-col gap-2 rounded-xl border bg-muted/20 p-4 text-sm sm:flex-row sm:items-center">
        <div className="flex-1 space-y-0.5">
          <p className="font-medium">Need a template?</p>
          <p className="text-xs text-muted-foreground">Columns: phone (required, with country code), name, email, plus any custom fields.</p>
        </div>
        <Button variant="outline" size="sm" onClick={downloadSample}>
          <Download /> Sample CSV
        </Button>
      </div>
    </div>
  )
}

// ───────────────────────── 2. mapping ─────────────────────────

const TARGETS: { value: ColumnTarget; label: string }[] = [
  { value: 'phone', label: 'Phone number' },
  { value: 'name', label: 'Name' },
  { value: 'email', label: 'Email' },
  { value: 'attribute', label: 'Custom attribute' },
  { value: 'ignore', label: 'Don’t import' },
]

export function MappingStep({
  fields,
  sample,
  mapping,
  onMappingChange,
  country,
  onCountryChange,
  error,
}: {
  fields: string[]
  sample: Record<string, string>[]
  mapping: Record<string, ColumnMapping>
  onMappingChange: (m: Record<string, ColumnMapping>) => void
  country: CountryCode
  onCountryChange: (c: CountryCode) => void
  error: string | null
}) {
  const setTarget = (field: string, target: ColumnTarget) => {
    const next = { ...mapping }
    // phone / name / email are single-column targets: demote any previous owner.
    if (target === 'phone' || target === 'name' || target === 'email') {
      for (const [f, m] of Object.entries(next)) if (f !== field && m.target === target) next[f] = { ...m, target: 'attribute' }
    }
    next[field] = { ...next[field]!, target }
    onMappingChange(next)
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-2 rounded-xl border bg-muted/20 p-3 sm:grid-cols-[1fr_15rem] sm:items-center">
        <div>
          <Label htmlFor="import-country" className="text-sm font-medium">
            Default country code
          </Label>
          <p className="text-xs text-muted-foreground">Used for numbers without a country code (e.g. 98765 43210).</p>
        </div>
        <CountrySelect id="import-country" value={country} onChange={onCountryChange} />
      </div>

      {error ? (
        <p role="alert" className="flex items-center gap-2 text-sm text-destructive">
          <AlertTriangle className="size-4 shrink-0" aria-hidden /> {error}
        </p>
      ) : null}

      <ul className="divide-y rounded-xl border">
        {fields.map((f) => {
          const m = mapping[f] ?? { target: 'ignore' as const, attributeKey: f }
          const example = sample.map((r) => r[f]).find((v) => v && v.trim()) ?? ''
          return (
            <li key={f} className="grid gap-2 p-3 sm:grid-cols-[minmax(0,1fr)_11rem_minmax(0,10rem)] sm:items-center">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{f}</p>
                <p className="truncate font-numeric text-xs text-muted-foreground">{example || <span className="italic">empty</span>}</p>
              </div>
              <Select value={m.target} onValueChange={(v) => setTarget(f, v as ColumnTarget)}>
                <SelectTrigger className={cn('w-full', m.target === 'phone' && 'border-primary/50')} aria-label={`Import “${f}” as`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TARGETS.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {m.target === 'attribute' ? (
                <Input
                  value={m.attributeKey}
                  onChange={(e) => onMappingChange({ ...mapping, [f]: { ...m, attributeKey: e.target.value } })}
                  className="font-mono text-sm"
                  aria-label={`Attribute key for “${f}”`}
                  placeholder="attribute_key"
                />
              ) : (
                <span className="hidden sm:block" />
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

// ───────────────────────── 3. options ─────────────────────────

export function OptionsStep({ options, onChange }: { options: ImportOptions; onChange: (o: ImportOptions) => void }) {
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Label className="text-sm font-medium">Tag imported contacts</Label>
        <TagMultiSelect value={options.tagIds} onChange={(tagIds) => onChange({ ...options, tagIds })} />
        <p className="text-xs text-muted-foreground">Handy for targeting this list in a campaign later.</p>
      </div>

      <div
        className={cn(
          'flex items-start gap-3 rounded-xl border p-4 transition-colors',
          options.consent ? 'border-success/40 bg-success/6' : 'bg-muted/20',
        )}
      >
        <Checkbox
          id="import-consent"
          checked={options.consent}
          onCheckedChange={(v) => onChange({ ...options, consent: v === true })}
          className="mt-0.5 size-[18px] data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground"
        />
        <div className="space-y-1">
          <Label htmlFor="import-consent" className="text-sm leading-snug font-medium">
            These contacts have opted in to receive WhatsApp messages from us
          </Label>
          <p className="text-xs text-muted-foreground">
            {options.consent ? (
              <>
                New contacts are imported as <span className="font-medium text-success">Opted in</span>. Existing opt-outs are always kept.
              </>
            ) : (
              <>
                Without confirmation, contacts are imported as <span className="font-medium text-warning">Pending</span> and excluded from campaigns unless you include pending contacts.
              </>
            )}
          </p>
        </div>
        <ShieldCheck className={cn('ml-auto size-5 shrink-0', options.consent ? 'text-success' : 'text-muted-foreground/50')} aria-hidden />
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium" id="dup-label">
          If a phone number already exists
        </p>
        <RadioGroup
          value={options.duplicates}
          onValueChange={(v) => onChange({ ...options, duplicates: v as ImportOptions['duplicates'] })}
          aria-labelledby="dup-label"
          className="grid gap-2 sm:grid-cols-2"
        >
          {(
            [
              { value: 'update', title: 'Update existing', desc: 'Fill in name/email, merge attributes and apply tags.' },
              { value: 'skip', title: 'Skip duplicates', desc: 'Leave existing contacts untouched.' },
            ] as const
          ).map((o) => (
            <Label
              key={o.value}
              htmlFor={`dup-${o.value}`}
              className={cn(
                'flex cursor-pointer items-start gap-3 rounded-xl border p-3 font-normal transition-colors hover:bg-accent/40',
                options.duplicates === o.value && 'border-primary/50 bg-muted',
              )}
            >
              <RadioGroupItem id={`dup-${o.value}`} value={o.value} className="mt-0.5" />
              <span className="space-y-0.5">
                <span className="block text-sm font-medium">{o.title}</span>
                <span className="block text-xs text-muted-foreground">{o.desc}</span>
              </span>
            </Label>
          ))}
        </RadioGroup>
      </div>
    </div>
  )
}

// ───────────────────────── 4. preview ─────────────────────────

export function PreviewStep({ prepared, options, newSlots = null }: { prepared: Prepared; options: ImportOptions; newSlots?: number | null }) {
  const { byId } = useTags()
  const first = prepared.rows.slice(0, 5)
  const attrKeys = Array.from(new Set(first.flatMap((r) => Object.keys(r.attributes)))).slice(0, 2)

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Ready to import" value={prepared.rows.length} tone="success" />
        <Stat label="Invalid phone" value={prepared.invalid.length} tone={prepared.invalid.length ? 'destructive' : 'muted'} />
        <Stat label="Duplicates in file" value={prepared.duplicatesInFile} tone="muted" />
      </div>

      {newSlots !== null ? (
        <div role="status" className="rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm">
          <span className="font-medium">
            {formatNumber(Math.min(prepared.rows.length, newSlots))} of {formatNumber(prepared.rows.length)} rows will be imported
          </span>
          <span className="text-muted-foreground">
            {' '}
            — your free trial has room for {formatNumber(newSlots)} more new contact{newSlots === 1 ? '' : 's'}.
            {prepared.rows.length > newSlots ? ' Remaining new rows are skipped (plan limit); existing contacts can still be updated.' : ''}
          </span>
        </div>
      ) : null}

      {prepared.invalid.length ? (
        <div className="flex flex-col gap-2 rounded-xl border border-destructive/25 bg-destructive/5 p-3 sm:flex-row sm:items-center">
          <p className="flex-1 text-sm">
            <span className="font-medium">{formatNumber(prepared.invalid.length)} rows</span>
            <span className="text-muted-foreground"> will be skipped — e.g. row {prepared.invalid[0]!.line + 1}: “{prepared.invalid[0]!.value || 'empty'}” ({prepared.invalid[0]!.reason.toLowerCase()}).</span>
          </p>
          <Button variant="outline" size="sm" onClick={() => downloadInvalid(prepared.invalid)}>
            <Download /> Invalid rows
          </Button>
        </div>
      ) : null}

      {first.length ? (
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full min-w-[480px] text-sm">
            <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Phone</th>
                <th className="px-3 py-2 font-medium">Name</th>
                <th className="px-3 py-2 font-medium">Email</th>
                {attrKeys.map((k) => (
                  <th key={k} className="px-3 py-2 font-mono font-medium">
                    {k}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {first.map((r) => (
                <tr key={r.phone}>
                  <td className="px-3 py-2 font-numeric whitespace-nowrap">{formatPhone(r.phone)}</td>
                  <td className="max-w-40 truncate px-3 py-2">{r.name ?? <span className="text-muted-foreground">—</span>}</td>
                  <td className="max-w-48 truncate px-3 py-2">{r.email ?? <span className="text-muted-foreground">—</span>}</td>
                  {attrKeys.map((k) => (
                    <td key={k} className="max-w-32 truncate px-3 py-2">
                      {r.attributes[k] ?? <span className="text-muted-foreground">—</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">No valid rows to import. Check the phone column mapping and default country.</p>
      )}

      <dl className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <div className="flex items-center gap-1.5">
          <dt className="text-muted-foreground">Status:</dt>
          <dd className={cn('font-medium', options.consent ? 'text-success' : 'text-warning')}>{options.consent ? 'Opted in' : 'Pending'}</dd>
        </div>
        <div className="flex items-center gap-1.5">
          <dt className="text-muted-foreground">Duplicates:</dt>
          <dd className="font-medium">{options.duplicates === 'update' ? 'Update existing' : 'Skip'}</dd>
        </div>
        {options.tagIds.length ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <dt className="text-muted-foreground">Tags:</dt>
            {options.tagIds.map((id) => {
              const t = byId.get(id)
              return t ? <TagBadge key={id} name={t.name} color={t.color} size="sm" /> : null
            })}
          </div>
        ) : null}
      </dl>
    </div>
  )
}

function Stat({ label, value, tone }: { label: string; value: number; tone: 'success' | 'destructive' | 'muted' | 'info' }) {
  return (
    <div className="rounded-xl border bg-card p-3">
      <p
        className={cn(
          'font-numeric text-xl font-semibold',
          tone === 'success' && 'text-success',
          tone === 'destructive' && 'text-destructive',
          tone === 'info' && 'text-info',
        )}
      >
        {formatNumber(value)}
      </p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  )
}

// ───────────────────────── 5. progress / summary ─────────────────────────

export function ProgressStep({ done, total, result }: { done: number; total: number; result: ImportResult }) {
  const pct = total ? Math.round((done / total) * 100) : 0
  return (
    <div className="space-y-4 py-4" aria-live="polite">
      <div className="flex items-center gap-3">
        <Spinner className="text-primary-ink" />
        <p className="text-sm font-medium">
          Importing… <span className="font-numeric text-muted-foreground">{formatNumber(done)} / {formatNumber(total)}</span>
        </p>
        <span className="ml-auto font-numeric text-sm font-semibold">{pct}%</span>
      </div>
      <Progress value={pct} aria-label="Import progress" />
      <p className="font-numeric text-xs text-muted-foreground">
        {formatNumber(result.created)} created · {formatNumber(result.updated)} updated · {formatNumber(result.skipped)} skipped
      </p>
      <p className="text-xs text-muted-foreground">Keep this window open until the import finishes.</p>
    </div>
  )
}

export function SummaryStep({ result, invalid, cancelled }: { result: ImportResult; invalid: InvalidRow[]; cancelled: boolean }) {
  const items = [
    { label: 'Created', value: result.created, icon: UserPlus, className: 'text-success bg-success/10' },
    { label: 'Updated', value: result.updated, icon: UserCheck, className: 'text-info bg-info/10' },
    { label: 'Skipped', value: result.skipped, icon: UserX, className: 'text-muted-foreground bg-muted' },
    ...(result.planLimited > 0
      ? [{ label: 'Plan limit', value: result.planLimited, icon: AlertTriangle, className: 'text-warning bg-warning/10' }]
      : []),
    { label: 'Invalid', value: result.invalid, icon: AlertTriangle, className: 'text-destructive bg-destructive/10' },
  ]
  return (
    <div className="space-y-4">
      <div className="flex flex-col items-center gap-2 py-2 text-center">
        <span className={cn('flex size-12 items-center justify-center rounded-2xl', cancelled ? 'bg-warning/12 text-warning' : 'bg-success/12 text-success')}>
          {cancelled ? <AlertTriangle className="size-6" aria-hidden /> : <CheckCircle2 className="size-6" aria-hidden />}
        </span>
        <h3 className="text-base font-semibold">{cancelled ? 'Import stopped' : 'Import complete'}</h3>
        <p className="text-sm text-muted-foreground">
          {cancelled ? 'Rows processed before you stopped were saved.' : 'Your contacts are ready for campaigns and the inbox.'}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {items.map((i) => (
          <div key={i.label} className="flex items-center gap-2.5 rounded-xl border bg-card p-3">
            <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-lg', i.className)}>
              <i.icon className="size-4" aria-hidden />
            </span>
            <div>
              <p className="font-numeric text-lg leading-tight font-semibold">{formatNumber(i.value)}</p>
              <p className="text-xs text-muted-foreground">{i.label}</p>
            </div>
          </div>
        ))}
      </div>
      {result.failed ? (
        <p className="rounded-lg border border-destructive/30 bg-destructive/6 px-3 py-2 text-sm text-destructive">
          {formatNumber(result.failed)} rows couldn’t be saved because of a server error. Try importing the file again — existing contacts will be updated, not duplicated.
        </p>
      ) : null}
      {invalid.length ? (
        <Button variant="outline" className="w-full" onClick={() => downloadInvalid(invalid)}>
          <Download /> Download {formatNumber(invalid.length)} invalid rows
        </Button>
      ) : null}
    </div>
  )
}
