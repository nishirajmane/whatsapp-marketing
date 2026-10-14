import { toast } from 'sonner'

import { ApiError, getErrorMessage } from '@/lib/api'
import { toastPlanLimit } from '@/lib/plan'

export type SendErrorHandlers = {
  navigate: (to: string) => void
  /** e.g. open the template picker when the 24h window closed */
  onWindowClosed?: () => void
}

/** Business errors that mean nothing was stored server-side (safe to restore the draft). */
export const NOT_STORED_CODES = new Set([
  'WINDOW_CLOSED',
  'OPTED_OUT',
  'PLAN_LIMIT_MESSAGES',
  'WHATSAPP_NOT_CONNECTED',
  'VALIDATION_ERROR',
  'INVALID_VARIABLES',
  'TEMPLATE_NOT_APPROVED',
  'NOT_FOUND',
  'FORBIDDEN',
  'RATE_LIMITED',
  'UNAUTHENTICATED',
  'NETWORK_ERROR',
  'TIMEOUT',
])

/** Toast a friendly message for a failed send (`api.messages.send`). */
export function toastSendError(err: unknown, { navigate, onWindowClosed }: SendErrorHandlers) {
  if (toastPlanLimit(err, navigate)) return
  const code = err instanceof ApiError ? err.code : ''
  switch (code) {
    case 'WINDOW_CLOSED':
      toast.error('Customer service window closed', {
        description: 'More than 24 hours have passed since the customer’s last message. Send an approved template instead.',
        action: onWindowClosed ? { label: 'Send template', onClick: onWindowClosed } : undefined,
      })
      return
    case 'OPTED_OUT':
      toast.error('This contact opted out', {
        description: 'They can’t receive templates until they message START (or you update their opt-in status with consent).',
      })
      return
    case 'WHATSAPP_NOT_CONNECTED':
      toast.error('WhatsApp isn’t connected', {
        description: 'Connect your WhatsApp Business number to send messages.',
        action: { label: 'Connect', onClick: () => navigate('/settings?tab=whatsapp') },
      })
      return
    default:
      toast.error('Message not sent', { description: getErrorMessage(err) })
  }
}
