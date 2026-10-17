import { Clock, LayoutTemplate, MessageSquare, OctagonX, Tag } from 'lucide-react'

import type { AutomationStepType } from '@/lib/types'
import type { AutoLang } from '@/lib/i18n/automations'

/** Icon per step type (always shown with its word). */
export const STEP_ICON: Record<AutomationStepType, typeof MessageSquare> = {
  text: MessageSquare,
  template: LayoutTemplate,
  wait: Clock,
  tag: Tag,
  stop: OctagonX,
}

/** Short day names, Monday first (matches business hours `days`: Mon = 1 … Sun = 7). */
export const DAY_NAMES: Record<AutoLang, string[]> = {
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  hi: ['सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि', 'रवि'],
}
