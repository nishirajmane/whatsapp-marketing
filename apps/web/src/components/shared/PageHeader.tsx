import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

export type PageHeaderProps = {
  title: ReactNode
  description?: ReactNode
  /** Right-aligned actions (buttons). Wrap below the title on mobile. */
  actions?: ReactNode
  /** Small element above the title (back link, eyebrow, badge). */
  eyebrow?: ReactNode
  /** Extra content under the header (tabs, filters). */
  children?: ReactNode
  className?: string
}

/**
 * Page title block used at the top of every page.
 *
 * @example
 * <PageHeader
 *   title="Contacts"
 *   description="Everyone you can message on WhatsApp."
 *   actions={<Button><Plus /> Add contact</Button>}
 * />
 */
export function PageHeader({ title, description, actions, eyebrow, children, className }: PageHeaderProps) {
  return (
    <header className={cn('flex flex-col gap-4 pb-6', className)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1">
          {eyebrow ? <div className="mb-2 text-sm text-muted-foreground">{eyebrow}</div> : null}
          <h1 className="text-2xl font-semibold tracking-tight text-balance text-foreground sm:text-[1.75rem]">{title}</h1>
          {description ? <p className="max-w-2xl text-sm text-pretty text-muted-foreground">{description}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2 [&>*]:max-sm:flex-1">{actions}</div> : null}
      </div>
      {children}
    </header>
  )
}
