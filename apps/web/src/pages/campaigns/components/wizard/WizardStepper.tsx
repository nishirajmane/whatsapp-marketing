import { motion } from 'motion/react'
import { Check } from 'lucide-react'

import { cn } from '@/lib/utils'
import { STEPS, type StepKey } from '../../wizard/wizardModel'

export function WizardStepper({
  current,
  reachable,
  completed,
  onSelect,
}: {
  current: StepKey
  /** steps the user may jump to */
  reachable: Set<StepKey>
  completed: Set<StepKey>
  onSelect: (step: StepKey) => void
}) {
  const index = STEPS.findIndex((s) => s.key === current)
  const step = STEPS[index]!
  return (
    <nav aria-label="Campaign steps" className="rounded-xl border bg-card p-3 shadow-xs sm:p-4">
      {/* compact (mobile) */}
      <div className="sm:hidden">
        <div className="mb-2 flex items-baseline justify-between">
          <p className="text-sm font-semibold">{step.label}</p>
          <p className="font-numeric text-xs text-muted-foreground">
            Step {index + 1} of {STEPS.length}
          </p>
        </div>
        <div className="flex gap-1.5" aria-hidden>
          {STEPS.map((s, i) => (
            <span key={s.key} className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
              <motion.span
                className="block h-full rounded-full bg-primary"
                initial={false}
                animate={{ width: i <= index ? '100%' : completed.has(s.key) ? '100%' : '0%', opacity: i === index ? 1 : 0.55 }}
                transition={{ duration: 0.3 }}
              />
            </span>
          ))}
        </div>
      </div>

      {/* full (≥ sm) */}
      <ol className="hidden items-center sm:flex">
        {STEPS.map((s, i) => {
          const isCurrent = s.key === current
          const isDone = completed.has(s.key) && !isCurrent
          const canGo = reachable.has(s.key) && !isCurrent
          return (
            <li key={s.key} className={cn('flex items-center', i < STEPS.length - 1 && 'flex-1')}>
              <button
                type="button"
                onClick={() => canGo && onSelect(s.key)}
                disabled={!canGo && !isCurrent}
                aria-current={isCurrent ? 'step' : undefined}
                className={cn(
                  'group flex items-center gap-2.5 rounded-lg px-1.5 py-1 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                  canGo && 'cursor-pointer hover:bg-accent/60',
                  !canGo && !isCurrent && 'cursor-not-allowed',
                )}
              >
                <span
                  className={cn(
                    'relative flex size-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition-colors',
                    isCurrent && 'border-primary bg-primary text-primary-foreground shadow-sm shadow-primary/30',
                    isDone && 'border-primary/30 bg-primary/10 text-primary',
                    !isCurrent && !isDone && 'bg-background text-muted-foreground',
                  )}
                >
                  {isDone ? <Check className="size-4" aria-hidden /> : <span className="font-numeric">{i + 1}</span>}
                  {isCurrent ? <motion.span layoutId="step-ring" className="absolute -inset-1 rounded-full ring-2 ring-primary/25" /> : null}
                </span>
                <span className="hidden min-w-0 md:block">
                  <span className={cn('block text-sm font-medium', !isCurrent && !isDone && 'text-muted-foreground')}>{s.label}</span>
                  <span className="block truncate text-xs text-muted-foreground">{s.description}</span>
                </span>
                <span className="sr-only md:hidden">{s.label}</span>
              </button>
              {i < STEPS.length - 1 ? (
                <span className="mx-2 h-px flex-1 overflow-hidden bg-border" aria-hidden>
                  <motion.span
                    className="block h-full bg-primary/60"
                    initial={false}
                    animate={{ width: i < index ? '100%' : '0%' }}
                    transition={{ duration: 0.35 }}
                  />
                </span>
              ) : null}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
