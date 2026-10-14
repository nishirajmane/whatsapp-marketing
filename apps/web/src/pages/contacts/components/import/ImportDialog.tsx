import { useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { CountryCode } from 'libphonenumber-js'
import { ArrowLeft, ArrowRight, Check, Upload } from 'lucide-react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'

import { ResponsiveDialog } from '@/components/shared/ResponsiveDialog'
import { Button } from '@/components/ui/button'
import { useInvalidatePlan, usePlanUsage } from '@/hooks/usePlanUsage'
import { useWorkspaceId } from '@/hooks/useWorkspace'
import { getErrorMessage } from '@/lib/api'
import { toastPlanLimit } from '@/lib/plan'
import { parseCsvFile } from '@/lib/csv'
import { formatNumber } from '@/lib/format'
import { DEFAULT_COUNTRY } from '@/lib/phone'
import { qk } from '@/lib/queryKeys'
import { cn } from '@/lib/utils'
import {
  autoDetectMapping,
  MAX_IMPORT_BYTES,
  MAX_IMPORT_ROWS,
  prepareRows,
  runImport,
  type ColumnMapping,
  type ImportOptions,
  type ImportResult,
} from './importLogic'
import { MappingStep, OptionsStep, PreviewStep, ProgressStep, SummaryStep, UploadStep } from './ImportSteps'

type Step = 'upload' | 'mapping' | 'options' | 'preview' | 'importing' | 'done'
const VISIBLE_STEPS: { id: Step; label: string }[] = [
  { id: 'upload', label: 'Upload' },
  { id: 'mapping', label: 'Columns' },
  { id: 'options', label: 'Options' },
  { id: 'preview', label: 'Review' },
]

const EMPTY_RESULT: ImportResult = { created: 0, updated: 0, skipped: 0, invalid: 0, failed: 0, planLimited: 0 }

function Stepper({ step }: { step: Step }) {
  const idx = step === 'importing' || step === 'done' ? VISIBLE_STEPS.length : VISIBLE_STEPS.findIndex((s) => s.id === step)
  return (
    <ol className="mb-5 flex items-center gap-1.5" aria-label="Import steps">
      {VISIBLE_STEPS.map((s, i) => (
        <li key={s.id} className="flex flex-1 items-center gap-1.5" aria-current={i === idx ? 'step' : undefined}>
          <span
            className={cn(
              'flex size-6 shrink-0 items-center justify-center rounded-full font-numeric text-[11px] font-semibold ring-1 ring-inset',
              i < idx && 'bg-primary text-primary-foreground ring-primary',
              i === idx && 'bg-muted text-primary-ink ring-primary/40',
              i > idx && 'text-muted-foreground ring-border',
            )}
          >
            {i < idx ? <Check className="size-3.5" aria-hidden /> : i + 1}
          </span>
          <span className={cn('truncate text-xs font-medium max-sm:hidden', i === idx ? 'text-foreground' : 'text-muted-foreground')}>{s.label}</span>
          {i < VISIBLE_STEPS.length - 1 ? <span className={cn('h-px flex-1', i < idx ? 'bg-primary/50' : 'bg-border')} aria-hidden /> : null}
        </li>
      ))}
    </ol>
  )
}

export function ImportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const ws = useWorkspaceId()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { contactsRemaining } = usePlanUsage()
  const invalidatePlan = useInvalidatePlan()
  const [step, setStep] = useState<Step>('upload')
  const [file, setFile] = useState<File | null>(null)
  const [parsing, setParsing] = useState(false)
  const [parseError, setParseError] = useState<string | null>(null)
  const [fields, setFields] = useState<string[]>([])
  const [rows, setRows] = useState<Record<string, string>[]>([])
  const [mapping, setMapping] = useState<Record<string, ColumnMapping>>({})
  const [country, setCountry] = useState<CountryCode>(DEFAULT_COUNTRY)
  const [options, setOptions] = useState<ImportOptions>({ tagIds: [], consent: false, duplicates: 'update' })
  const [progress, setProgress] = useState({ done: 0, result: EMPTY_RESULT })
  const [cancelled, setCancelled] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  const phoneMapped = Object.values(mapping).some((m) => m.target === 'phone')
  const needPrepared = step === 'preview' || step === 'importing' || step === 'done'
  const prepared = useMemo(() => (needPrepared ? prepareRows(rows, mapping, country) : null), [needPrepared, rows, mapping, country])

  const resetAll = () => {
    setStep('upload')
    setFile(null)
    setParseError(null)
    setFields([])
    setRows([])
    setMapping({})
    setOptions({ tagIds: [], consent: false, duplicates: 'update' })
    setProgress({ done: 0, result: EMPTY_RESULT })
    setCancelled(false)
  }

  const onFile = async (f: File) => {
    setParseError(null)
    if (!/\.csv$/i.test(f.name) && f.type && !/csv|excel|text\/plain/.test(f.type)) {
      setParseError('Please choose a .csv file. In Excel or Google Sheets use File → Download/Save as → CSV.')
      return
    }
    if (f.size > MAX_IMPORT_BYTES) {
      setParseError('This file is larger than 20 MB. Split it into smaller files and import them one by one.')
      return
    }
    setFile(f)
    setParsing(true)
    try {
      const parsed = await parseCsvFile(f, { maxRows: MAX_IMPORT_ROWS })
      if (!parsed.fields.length || !parsed.rows.length) {
        setParseError('No rows found. Make sure the first row contains column names.')
        setFile(null)
        return
      }
      if (parsed.rows.length > MAX_IMPORT_ROWS) {
        setParseError(`This file has more than ${formatNumber(MAX_IMPORT_ROWS)} rows. Split it into smaller files.`)
        setFile(null)
        return
      }
      setFields(parsed.fields)
      setRows(parsed.rows)
      setMapping(autoDetectMapping(parsed.fields, parsed.rows.slice(0, 50)))
      if (parsed.errors.length) toast.warning('Some rows look malformed', { description: parsed.errors[0] })
    } catch (err) {
      setParseError(getErrorMessage(err, 'Could not read this file'))
      setFile(null)
    } finally {
      setParsing(false)
    }
  }

  const start = async () => {
    if (!prepared || !prepared.rows.length) return
    setStep('importing')
    setCancelled(false)
    const controller = new AbortController()
    abortRef.current = controller
    try {
      const result = await runImport(ws, prepared, options, {
        signal: controller.signal,
        maxNewContacts: contactsRemaining,
        onProgress: (done, r) => setProgress({ done, result: r }),
      })
      setProgress((p) => ({ ...p, result }))
      setCancelled(controller.signal.aborted)
      setStep('done')
      if (!controller.signal.aborted) {
        toast.success(`Imported ${formatNumber(result.created + result.updated)} contacts`)
        if (result.planLimited > 0) {
          toast.warning(`${formatNumber(result.planLimited)} contacts skipped (plan limit)`, {
            description: 'The free trial includes up to 50 contacts.',
            action: { label: 'Upgrade', onClick: () => navigate('/settings?tab=plan') },
          })
        }
      }
    } catch (err) {
      if (!toastPlanLimit(err, navigate)) toast.error(getErrorMessage(err, 'Import failed'))
      setCancelled(true)
      setStep('done')
    } finally {
      abortRef.current = null
      void queryClient.invalidateQueries({ queryKey: qk.contacts(ws) })
      void queryClient.invalidateQueries({ queryKey: qk.tags(ws) })
      invalidatePlan()
    }
  }

  const close = (o: boolean) => {
    if (step === 'importing') return
    onOpenChange(o)
    if (!o) setTimeout(resetAll, 300)
  }

  const next = () => {
    if (step === 'upload') setStep('mapping')
    else if (step === 'mapping') setStep('options')
    else if (step === 'options') setStep('preview')
    else if (step === 'preview') void start()
  }
  const back = () => {
    if (step === 'mapping') setStep('upload')
    else if (step === 'options') setStep('mapping')
    else if (step === 'preview') setStep('options')
  }

  const canNext =
    (step === 'upload' && !!file && !parsing && !parseError && rows.length > 0) ||
    (step === 'mapping' && phoneMapped) ||
    step === 'options' ||
    (step === 'preview' && !!prepared?.rows.length)

  const footer =
    step === 'done' ? (
      <>
        <Button variant="outline" onClick={resetAll}>
          <Upload /> Import another file
        </Button>
        <Button onClick={() => close(false)}>Done</Button>
      </>
    ) : step === 'importing' ? (
      <Button variant="outline" onClick={() => abortRef.current?.abort()}>
        Stop import
      </Button>
    ) : (
      <>
        {step !== 'upload' ? (
          <Button variant="ghost" onClick={back} className="sm:mr-auto">
            <ArrowLeft /> Back
          </Button>
        ) : null}
        <Button variant="outline" onClick={() => close(false)}>
          Cancel
        </Button>
        <Button onClick={next} disabled={!canNext}>
          {step === 'preview' ? (
            <>
              <Upload /> Import {prepared ? formatNumber(prepared.rows.length) : ''} contacts
            </>
          ) : (
            <>
              Continue <ArrowRight />
            </>
          )}
        </Button>
      </>
    )

  const descriptions: Record<Step, string> = {
    upload: 'Upload a CSV exported from Excel, Google Sheets or your CRM.',
    mapping: 'Tell us what each column contains. We detected the obvious ones.',
    options: 'Choose tags, consent and how to handle existing contacts.',
    preview: 'Check a few normalised rows before importing.',
    importing: 'Saving contacts in batches of 500.',
    done: 'Here’s what happened.',
  }

  return (
    <ResponsiveDialog open={open} onOpenChange={close} title="Import contacts" description={descriptions[step]} size="lg" footer={footer}>
      <Stepper step={step} />
      {step === 'upload' ? (
        <UploadStep
          file={file}
          rowCount={rows.length}
          columnCount={fields.length}
          parsing={parsing}
          error={parseError}
          onFile={(f) => void onFile(f)}
          onClear={() => {
            setFile(null)
            setRows([])
            setFields([])
            setParseError(null)
          }}
        />
      ) : null}
      {step === 'mapping' ? (
        <MappingStep
          fields={fields}
          sample={rows.slice(0, 20)}
          mapping={mapping}
          onMappingChange={setMapping}
          country={country}
          onCountryChange={setCountry}
          error={phoneMapped ? null : 'Choose which column contains the phone number.'}
        />
      ) : null}
      {step === 'options' ? <OptionsStep options={options} onChange={setOptions} /> : null}
      {step === 'preview' && prepared ? <PreviewStep prepared={prepared} options={options} newSlots={contactsRemaining} /> : null}
      {step === 'importing' && prepared ? <ProgressStep done={progress.done} total={prepared.rows.length} result={progress.result} /> : null}
      {step === 'done' ? <SummaryStep result={progress.result} invalid={prepared?.invalid ?? []} cancelled={cancelled} /> : null}
    </ResponsiveDialog>
  )
}
