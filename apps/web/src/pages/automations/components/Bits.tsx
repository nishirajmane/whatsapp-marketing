import type { ReactNode } from 'react'
import { Clock, Info, Languages } from 'lucide-react'

import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { HINDI_FONT_STYLE, type AutoKey, type AutoLang, type T } from '@/lib/i18n/automations'
import { cn } from '@/lib/utils'

/** Big two-option language switch (English / हिन्दी). Remembered in localStorage. */
export function LangSwitch({ lang, setLang, t }: { lang: AutoLang; setLang: (l: AutoLang) => void; t: T }) {
  const opts: { value: AutoLang; label: string }[] = [
    { value: 'en', label: 'English' },
    { value: 'hi', label: 'हिन्दी' },
  ]
  return (
    <div role="group" aria-label={t('language')} className="inline-flex rounded-xl bg-muted p-1">
      {opts.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={lang === o.value}
          onClick={() => setLang(o.value)}
          style={o.value === 'hi' ? HINDI_FONT_STYLE : undefined}
          className={cn(
            'inline-flex min-h-12 items-center gap-2 rounded-lg px-4 text-base font-semibold text-muted-foreground transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
            lang === o.value && 'bg-background text-foreground shadow-sm',
          )}
        >
          {o.value === 'en' ? <Languages className="size-5" aria-hidden /> : null}
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Info icon that opens a one-line plain explanation. Tap or hover. */
export function Hint({ text, label }: { text: string; label: string }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={label}
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <Info className="size-5" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent className="max-w-72 text-[15px] leading-snug">{text}</PopoverContent>
    </Popover>
  )
}

/** Heading for a field or section: words first, optional info icon beside them. */
export function Title({ children, hint, t, htmlFor }: { children: ReactNode; hint?: AutoKey; t: T; htmlFor?: string }) {
  return (
    <div className="flex items-center gap-1">
      {htmlFor ? (
        <label htmlFor={htmlFor} className="text-lg font-semibold">
          {children}
        </label>
      ) : (
        <h2 className="text-lg font-semibold">{children}</h2>
      )}
      {hint ? <Hint text={t(hint)} label={t('moreInfo')} /> : null}
    </div>
  )
}

/** Helper text: never below 15px. */
export function Help({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('text-[15px] leading-relaxed text-muted-foreground', className)}>{children}</p>
}

/** The 24-hour rule, in plain words with a clock. */
export function WindowNote({ t }: { t: T }) {
  return (
    <section className="flex gap-3 rounded-xl border border-warning/50 bg-warning/10 p-4" aria-label={t('windowTitle')}>
      <Clock className="mt-0.5 size-6 shrink-0 text-foreground" aria-hidden />
      <div className="space-y-1">
        <p className="text-lg font-semibold">{t('windowTitle')}</p>
        <p className="text-[17px] leading-relaxed">{t('windowNote')}</p>
      </div>
    </section>
  )
}

/** Plain panel used for each wizard section. */
export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cn('space-y-4 rounded-xl border bg-card p-4 shadow-xs md:p-5', className)}>{children}</section>
}
