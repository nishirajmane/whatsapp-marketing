import type { UseFormReturn } from 'react-hook-form'

import type { AutoLang, T } from '@/lib/i18n/automations'
import type { Tag, Template } from '@/lib/types'
import type { FormValues } from '../automationForm'

/** Shared props for every wizard step. */
export type BuilderCtx = {
  t: T
  lang: AutoLang
  form: UseFormReturn<FormValues>
  tags: Tag[]
  approved: Template[] | undefined
  approvedLoading: boolean
  tagName: (id: string) => string | undefined
}
