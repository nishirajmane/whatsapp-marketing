import { useState, type ComponentProps } from 'react'
import { Eye, EyeOff } from 'lucide-react'

import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

export type PasswordInputProps = Omit<ComponentProps<'input'>, 'type'>

/** Password input with a show/hide toggle (works with react-hook-form `register`). */
export function PasswordInput({ className, ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="relative">
      <Input type={visible ? 'text' : 'password'} className={cn('pr-11', className)} {...props} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="absolute top-1/2 right-1 flex size-9 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:size-7"
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        tabIndex={-1}
      >
        {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  )
}

/** 0–4 password strength score (length + variety). */
export function passwordScore(pw: string): number {
  if (!pw) return 0
  let s = 0
  if (pw.length >= 8) s++
  if (pw.length >= 12) s++
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++
  return Math.min(s, 4)
}

/** Small 4-segment strength meter. */
export function PasswordStrength({ password, className }: { password: string; className?: string }) {
  const score = passwordScore(password)
  const labels = ['Too short', 'Weak', 'Okay', 'Good', 'Strong']
  const color = ['bg-muted', 'bg-destructive', 'bg-warning', 'bg-primary', 'bg-success'][score]
  if (!password) return null
  return (
    <div className={cn('flex items-center gap-2', className)} aria-live="polite">
      <div className="flex flex-1 gap-1">
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={cn('h-1 flex-1 rounded-full transition-colors', i <= score ? color : 'bg-muted')} />
        ))}
      </div>
      <span className="w-16 text-right text-xs text-muted-foreground">{labels[score]}</span>
    </div>
  )
}
