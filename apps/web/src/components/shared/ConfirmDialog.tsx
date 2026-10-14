import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/animate-ui/components/radix/alert-dialog'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { getErrorMessage } from '@/lib/api'
import { cn } from '@/lib/utils'

export type ConfirmDialogProps = {
  /** Trigger element (rendered with asChild). Omit when controlling `open`. */
  trigger?: ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
  title: ReactNode
  description?: ReactNode
  /** Extra content between description and buttons. */
  children?: ReactNode
  confirmLabel?: ReactNode
  cancelLabel?: ReactNode
  /** destructive (default) shows a red confirm button */
  variant?: 'destructive' | 'default'
  /**
   * Called on confirm. If it returns a promise the button shows a spinner and
   * the dialog stays open until it resolves. Throwing shows an error toast
   * and keeps the dialog open.
   */
  onConfirm: () => unknown | Promise<unknown>
  /** Disable the confirm button (e.g. until a checkbox is ticked). */
  confirmDisabled?: boolean
}

/**
 * Confirmation dialog for destructive or irreversible actions.
 *
 * @example
 * <ConfirmDialog
 *   trigger={<Button variant="destructive">Delete</Button>}
 *   title="Delete 3 contacts?"
 *   description="This can't be undone."
 *   confirmLabel="Delete"
 *   onConfirm={() => deleteMutation.mutateAsync(ids)}
 * />
 */
export function ConfirmDialog({
  trigger,
  open: openProp,
  onOpenChange,
  title,
  description,
  children,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'destructive',
  onConfirm,
  confirmDisabled,
}: ConfirmDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const open = openProp ?? internalOpen

  const setOpen = (next: boolean) => {
    if (pending && !next) return
    if (openProp === undefined) setInternalOpen(next)
    onOpenChange?.(next)
  }

  const handleConfirm = async () => {
    try {
      setPending(true)
      await onConfirm()
      setPending(false)
      if (openProp === undefined) setInternalOpen(false)
      onOpenChange?.(false)
    } catch (err) {
      setPending(false)
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      {trigger ? <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger> : null}
      <AlertDialogContent className="sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-base">{title}</AlertDialogTitle>
          {description ? <AlertDialogDescription>{description}</AlertDialogDescription> : null}
        </AlertDialogHeader>
        {children}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending} className="h-11 md:h-9">
            {cancelLabel}
          </AlertDialogCancel>
          <Button
            type="button"
            onClick={handleConfirm}
            disabled={pending || confirmDisabled}
            className={cn(variant === 'destructive' && 'bg-destructive text-white shadow-destructive/20 hover:bg-destructive/90 dark:text-destructive-foreground')}
          >
            {pending ? <Spinner /> : null}
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
