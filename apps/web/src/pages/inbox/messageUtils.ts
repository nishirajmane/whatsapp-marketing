import type { Json } from '@/lib/types'
import type { ThreadMessage } from './useInbox'

type Obj = Record<string, Json | undefined>
const obj = (v: Json | undefined): Obj | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : null)
const str = (v: Json | undefined): string | null => (typeof v === 'string' && v.trim() ? v : null)

/** Reacted-to wamid → latest emoji (inbound reactions). */
export function reactionTarget(m: ThreadMessage): { target: string; emoji: string } | null {
  if (m.type !== 'reaction') return null
  const r = obj(m.payload.reaction)
  const target = str(r?.message_id)
  if (!target) return null
  return { target, emoji: str(r?.emoji) ?? '' }
}

