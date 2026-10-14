import { Fragment } from 'react'
import { Link } from 'react-router'

import { PlusIcon, useAnimatedIcon } from '@/components/animated-icons'
import { LogoMark } from '@/components/brand/Logo'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { useRouteHandle } from '@/hooks/useRouteHandle'
import { cn } from '@/lib/utils'
import { ConnectionPill } from './ConnectionPill'
import { PlanPill } from './PlanPill'
import { ThemeToggle } from './ThemeToggle'
import { UserMenu } from './UserMenu'

function NewCampaignButton({ className }: { className?: string }) {
  const icon = useAnimatedIcon()
  return (
    <Button asChild size="sm" className={cn('h-9 gap-1.5 md:h-8', className)} {...icon.handlers}>
      <Link to="/campaigns/new">
        <PlusIcon ref={icon.ref} size={16} className="flex items-center justify-center" />
        New campaign
      </Link>
    </Button>
  )
}

/**
 * Sticky top bar. Desktop: sidebar toggle · breadcrumb · connection pill · theme · New campaign.
 * Mobile (< md): logo mark · page title · compact connection pill · account menu.
 */
export function TopBar() {
  const handle = useRouteHandle()
  const title = handle?.title ?? ''

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b bg-background/85 px-3 backdrop-blur-md supports-[backdrop-filter]:bg-background/70 md:rounded-t-xl md:px-4 pt-safe max-md:h-[calc(3.5rem+env(safe-area-inset-top))]">
      {/* desktop */}
      <div className="hidden min-w-0 flex-1 items-center gap-2 md:flex">
        <SidebarTrigger className="-ml-1 size-9" />
        <Separator orientation="vertical" className="mr-1 data-[orientation=vertical]:h-5" />
        <Breadcrumb className="min-w-0">
          <BreadcrumbList className="flex-nowrap">
            {handle?.parent ? (
              <Fragment>
                <BreadcrumbItem>
                  <BreadcrumbLink asChild>
                    <Link to={handle.parent.to}>{handle.parent.title}</Link>
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
              </Fragment>
            ) : null}
            <BreadcrumbItem className="min-w-0">
              <BreadcrumbPage className="truncate font-medium">{title}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* mobile */}
      <div className="flex min-w-0 flex-1 items-center gap-2.5 md:hidden">
        <Link to="/" aria-label="Dashboard" className="shrink-0 rounded-lg focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
          <LogoMark size={30} />
        </Link>
        <div className="min-w-0">
          {handle?.parent ? (
            <Link to={handle.parent.to} className="block truncate text-[11px] leading-tight text-muted-foreground">
              {handle.parent.title}
            </Link>
          ) : null}
          <p className="truncate text-base leading-tight font-semibold tracking-tight">{title}</p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 md:gap-2">
        <PlanPill />
        <ConnectionPill compact className="md:hidden" />
        <ConnectionPill className="hidden md:inline-flex" />
        <ThemeToggle className="hidden md:inline-flex" />
        <NewCampaignButton className="hidden md:inline-flex" />
        <UserMenu variant="avatar" className="md:hidden" />
      </div>
    </header>
  )
}
