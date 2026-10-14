import { Check } from 'lucide-react'

import { useTheme } from '@/hooks/useTheme'
import { cn } from '@/lib/utils'
import type { Theme } from '@/providers/contexts'
import { SettingsSection } from './SettingsSection'

/** Hard-coded palette swatches so previews look right regardless of the active theme. */
type Palette = { bg: string; card: string; side: string; line: string; text: string; muted: string; primary: string; accent: string }
const PALETTES: Record<'light' | 'dark', Palette> = {
  light: { bg: '#FFFFFF', card: '#FFFFFF', side: '#F5F5F3', line: '#E4E5E3', text: '#0B0F0D', muted: '#D5D7D5', primary: '#25D366', accent: '#F5A524' },
  dark: { bg: '#0B141A', card: '#111B21', side: '#0E181E', line: '#222E35', text: '#E9EDEF', muted: '#33434C', primary: '#25D366', accent: '#F5A524' },
}

function MiniUI({ p }: { p: Palette }) {
  return (
    <svg viewBox="0 0 160 100" className="h-full w-full" aria-hidden>
      <rect width="160" height="100" fill={p.bg} />
      <rect width="38" height="100" fill={p.side} />
      <line x1="38" y1="0" x2="38" y2="100" stroke={p.line} />
      <rect x="7" y="8" width="10" height="10" rx="3" fill={p.primary} />
      <rect x="20" y="11" width="12" height="4" rx="2" fill={p.muted} />
      {[28, 40, 52, 64].map((y, i) => (
        <rect key={y} x="7" y={y} width={i === 0 ? 24 : 20} height="6" rx="3" fill={i === 0 ? p.primary : p.muted} opacity={i === 0 ? 0.9 : 1} />
      ))}
      <rect x="46" y="8" width="44" height="6" rx="3" fill={p.text} opacity="0.85" />
      <rect x="46" y="18" width="64" height="4" rx="2" fill={p.muted} />
      {[46, 84, 122].map((x, i) => (
        <g key={x}>
          <rect x={x} y="30" width="34" height="24" rx="4" fill={p.card} stroke={p.line} />
          <rect x={x + 5} y="36" width="12" height="3" rx="1.5" fill={p.muted} />
          <rect x={x + 5} y="43" width="18" height="6" rx="2" fill={i === 1 ? p.accent : p.text} opacity="0.85" />
        </g>
      ))}
      <rect x="46" y="60" width="110" height="34" rx="4" fill={p.card} stroke={p.line} />
      <polyline points="52,86 66,78 80,82 94,70 108,74 122,64 136,68 150,62" fill="none" stroke={p.primary} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

const OPTIONS: { value: Theme; label: string; desc: string }[] = [
  { value: 'light', label: 'Light', desc: 'Bright and crisp' },
  { value: 'dark', label: 'Dark', desc: 'Easy on the eyes' },
  { value: 'system', label: 'System', desc: 'Follow your device' },
]

export function AppearanceSettings() {
  const { theme, setTheme, resolvedTheme } = useTheme()

  return (
    <SettingsSection title="Appearance" description={`Light, dark or follow your device. Nudge is currently in ${resolvedTheme} mode.`}>
      <div role="radiogroup" aria-label="Theme" className="grid gap-4 sm:grid-cols-3">
        {OPTIONS.map((o) => {
          const selected = theme === o.value
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setTheme(o.value)}
              className={cn(
                'group relative overflow-hidden rounded-xl border bg-card text-left shadow-xs transition-all outline-none hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50',
                selected ? 'border-primary ring-2 ring-primary/30' : 'hover:border-primary/40',
              )}
            >
              <div className="relative aspect-[16/10] overflow-hidden border-b">
                {o.value === 'system' ? (
                  <>
                    <div className="absolute inset-0">
                      <MiniUI p={PALETTES.light} />
                    </div>
                    <div className="absolute inset-0 [clip-path:polygon(55%_0,100%_0,100%_100%,45%_100%)]">
                      <MiniUI p={PALETTES.dark} />
                    </div>
                  </>
                ) : (
                  <MiniUI p={PALETTES[o.value]} />
                )}
              </div>
              <div className="flex items-center justify-between gap-2 px-4 py-3">
                <div>
                  <p className="text-sm font-medium">{o.label}</p>
                  <p className="text-xs text-muted-foreground">{o.desc}</p>
                </div>
                <span
                  className={cn(
                    'flex size-5 items-center justify-center rounded-full border transition-colors',
                    selected ? 'border-primary bg-primary text-primary-foreground' : 'border-input',
                  )}
                >
                  {selected ? <Check className="size-3" strokeWidth={3} /> : null}
                </span>
              </div>
            </button>
          )
        })}
      </div>
    </SettingsSection>
  )
}
