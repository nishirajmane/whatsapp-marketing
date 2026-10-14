import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, Copy } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export type CopyButtonProps = {
  value: string
  /** Visible label; omit for an icon-only button. */
  label?: string
  /** Toast text after copying (false = no toast). Default "Copied to clipboard". */
  toastMessage?: string | false
  variant?: 'outline' | 'ghost' | 'secondary' | 'default'
  size?: 'sm' | 'default' | 'icon' | 'icon-sm'
  className?: string
  'aria-label'?: string
}

async function writeClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Fallback for non-secure contexts.
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  }
}

/**
 * Copy-to-clipboard button with an animated check.
 * @example <CopyButton value={webhook.url} label="Copy" />
 */
export function CopyButton({
  value,
  label,
  toastMessage = 'Copied to clipboard',
  variant = 'outline',
  size,
  className,
  'aria-label': ariaLabel,
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const onCopy = async () => {
    const ok = await writeClipboard(value)
    if (!ok) {
      toast.error('Could not copy — select the text and copy manually.')
      return
    }
    setCopied(true)
    if (toastMessage) toast.success(toastMessage)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), 1800)
  }

  const iconOnly = !label
  return (
    <Button
      type="button"
      variant={variant}
      size={size ?? (iconOnly ? 'icon' : 'default')}
      onClick={onCopy}
      aria-label={ariaLabel ?? (label ? undefined : 'Copy to clipboard')}
      className={cn('relative', className)}
    >
      <span className="relative inline-flex size-4 items-center justify-center">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={copied ? 'check' : 'copy'}
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.4, opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="inline-flex"
          >
            {copied ? <Check className="size-4 text-success" /> : <Copy className="size-4" />}
          </motion.span>
        </AnimatePresence>
      </span>
      {label ? <span>{copied ? 'Copied' : label}</span> : null}
    </Button>
  )
}
