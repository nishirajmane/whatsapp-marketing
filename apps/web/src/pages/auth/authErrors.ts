import { getErrorMessage } from '@/lib/api'

/** Friendlier copy for common Supabase Auth errors. */
export function authErrorMessage(error: unknown): string {
  const raw = getErrorMessage(error, 'Something went wrong. Please try again.')
  const msg = raw.toLowerCase()
  if (msg.includes('invalid login credentials')) return 'Incorrect email or password.'
  if (msg.includes('email not confirmed')) return 'Please confirm your email first — check your inbox for the link.'
  if (msg.includes('user already registered') || msg.includes('already been registered'))
    return 'An account with this email already exists. Try signing in instead.'
  if (msg.includes('rate limit') || msg.includes('too many')) return 'Too many attempts. Please wait a minute and try again.'
  if (msg.includes('password should be') || msg.includes('weak password')) return 'Choose a stronger password (at least 8 characters).'
  if (msg.includes('same password') || msg.includes('different from the old')) return 'Your new password must be different from the current one.'
  if (msg.includes('failed to fetch') || msg.includes('network')) return 'Network error — check your connection and try again.'
  if (msg.includes('session') && msg.includes('missing')) return 'Your reset link has expired. Request a new one.'
  return raw
}
