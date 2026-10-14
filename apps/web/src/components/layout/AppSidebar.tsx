import { Link, NavLink, useLocation } from 'react-router'
import { ArrowRight, Plug } from 'lucide-react'

import { useAnimatedIcon } from '@/components/animated-icons'
import { Logo, LogoMark } from '@/components/brand/Logo'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from '@/components/ui/sidebar'
import { useWorkspace } from '@/hooks/useWorkspace'
import { cn } from '@/lib/utils'
import { NAV_ITEMS, type NavItem } from './nav'
import { UserMenu } from './UserMenu'

function isActive(item: NavItem, pathname: string) {
  return item.end ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`)
}

function SidebarNavItem({ item, active, badge }: { item: NavItem; active: boolean; badge?: number }) {
  const icon = useAnimatedIcon()
  const Icon = item.icon
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        asChild
        isActive={active}
        tooltip={badge ? `${item.label} · ${badge} unread` : item.label}
        className={cn(
          'relative h-9 gap-3 font-medium text-sidebar-foreground/80 transition-colors',
          'data-[active=true]:bg-sidebar-accent data-[active=true]:text-sidebar-accent-foreground data-[active=true]:shadow-xs',
          'data-[active=true]:before:absolute data-[active=true]:before:top-2 data-[active=true]:before:bottom-2 data-[active=true]:before:-left-2 data-[active=true]:before:w-[3px] data-[active=true]:before:rounded-full data-[active=true]:before:bg-primary group-data-[collapsible=icon]:data-[active=true]:before:hidden',
        )}
        {...icon.handlers}
      >
        <NavLink to={item.to} end={item.end}>
          <span className="relative flex size-4 items-center justify-center">
            <Icon ref={icon.ref} size={17} className={cn('flex items-center justify-center', active && 'text-primary')} />
            {badge ? (
              <span className="absolute -top-1 -right-1 hidden size-2 rounded-full bg-primary ring-2 ring-sidebar group-data-[collapsible=icon]:block" aria-hidden />
            ) : null}
          </span>
          <span>{item.label}</span>
        </NavLink>
      </SidebarMenuButton>
      {badge ? (
        <SidebarMenuBadge className="rounded-full bg-primary px-1.5 font-numeric text-[11px] text-primary-foreground peer-hover/menu-button:text-primary-foreground peer-data-[active=true]/menu-button:text-primary-foreground">
          {badge > 99 ? '99+' : badge}
        </SidebarMenuBadge>
      ) : null}
    </SidebarMenuItem>
  )
}

/** Desktop sidebar: collapsible to an icon rail (state persisted by SidebarProvider cookie). */
export function AppSidebar({ unread }: { unread: number }) {
  const { pathname } = useLocation()
  const { whatsapp, canManage } = useWorkspace()
  const main = NAV_ITEMS.filter((i) => i.key !== 'settings')
  const settings = NAV_ITEMS.find((i) => i.key === 'settings')!
  const showConnectCta = !whatsapp.isLoading && !whatsapp.isConnected && canManage

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader className="h-14 justify-center px-3 group-data-[collapsible=icon]:px-2">
        <Link to="/" className="flex items-center rounded-md focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:outline-none" aria-label="Kynzora Reach — Dashboard">
          <Logo size={26} className="group-data-[collapsible=icon]:hidden" />
          <LogoMark size={28} className="hidden group-data-[collapsible=icon]:block" />
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Workspace</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-0.5">
              {main.map((item) => (
                <SidebarNavItem key={item.key} item={item} active={isActive(item, pathname)} badge={item.badge === 'inbox' ? unread : undefined} />
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup className="mt-auto">
          {showConnectCta ? (
            <Link
              to="/settings?tab=whatsapp"
              className="group/cta mb-2 block rounded-xl border border-primary/20 bg-gradient-to-br from-primary/10 via-sidebar to-highlight/10 p-3 text-sm transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:outline-none group-data-[collapsible=icon]:hidden"
            >
              <span className="flex items-center gap-2 font-medium">
                <Plug className="size-4 text-primary" aria-hidden /> Connect WhatsApp
              </span>
              <span className="mt-1 block text-xs text-muted-foreground">Link your number to start sending campaigns.</span>
              <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary">
                Set up now <ArrowRight className="size-3 transition-transform group-hover/cta:translate-x-0.5" />
              </span>
            </Link>
          ) : null}
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarNavItem item={settings} active={isActive(settings, pathname)} />
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <UserMenu variant="sidebar" />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
