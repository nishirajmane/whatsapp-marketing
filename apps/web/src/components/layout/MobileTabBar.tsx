import { useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router'
import { motion } from 'motion/react'
import { ChevronRight, LogOut } from 'lucide-react'
import { toast } from 'sonner'

import { LayoutGridIcon, useAnimatedIcon } from '@/components/animated-icons'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/animate-ui/components/radix/sheet'
import { useAuth } from '@/hooks/useAuth'
import { useTheme } from '@/hooks/useTheme'
import { useWorkspace } from '@/hooks/useWorkspace'
import { cn } from '@/lib/utils'
import { MOBILE_MORE, MOBILE_TABS, NAV_BY_KEY, type NavItem } from './nav'
import { THEME_OPTIONS } from './theme-options'

function isActive(item: NavItem, pathname: string) {
  return item.end ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`)
}

const TAB_LABEL: Partial<Record<NavItem['key'], string>> = { dashboard: 'Home' }

function Tab({ item, active, badge }: { item: NavItem; active: boolean; badge?: number }) {
  const icon = useAnimatedIcon()
  const Icon = item.icon
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={icon.start}
      className={cn(
        'relative isolate flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
        active ? 'text-primary' : 'text-muted-foreground active:text-foreground',
      )}
      aria-label={badge ? `${item.label}, ${badge} unread` : undefined}
    >
      {active ? (
        <motion.span
          layoutId="mobile-tab-indicator"
          className="absolute inset-x-3 top-1 bottom-1 -z-10 rounded-xl bg-primary/10"
          transition={{ type: 'spring', stiffness: 500, damping: 40 }}
        />
      ) : null}
      <span className="relative">
        <Icon ref={icon.ref} size={22} className="flex items-center justify-center" />
        {badge ? (
          <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 font-numeric text-[10px] leading-none text-primary-foreground ring-2 ring-background">
            {badge > 99 ? '99+' : badge}
          </span>
        ) : null}
      </span>
      <span>{TAB_LABEL[item.key] ?? item.label}</span>
    </NavLink>
  )
}

/**
 * Fixed bottom tab bar for < md screens (Home, Inbox, Campaigns, Contacts, More).
 * The shell pads content by `--mobile-tabbar-h` so nothing hides behind it.
 */
export function MobileTabBar({ unread }: { unread: number }) {
  const { pathname } = useLocation()
  const [moreOpen, setMoreOpen] = useState(false)
  const moreIcon = useAnimatedIcon()
  const moreActive = MOBILE_MORE.some((k) => isActive(NAV_BY_KEY[k], pathname))

  return (
    <>
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/90 pb-safe backdrop-blur-lg supports-[backdrop-filter]:bg-background/75 md:hidden"
      >
        <div className="mx-auto flex max-w-lg items-stretch gap-1 px-2 py-1">
          {MOBILE_TABS.map((key) => {
            const item = NAV_BY_KEY[key]
            return <Tab key={key} item={item} active={isActive(item, pathname)} badge={item.badge === 'inbox' ? unread : undefined} />
          })}
          <button
            type="button"
            onClick={() => {
              moreIcon.start()
              setMoreOpen(true)
            }}
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
            className={cn(
              'relative isolate flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
              moreActive ? 'text-primary' : 'text-muted-foreground',
            )}
          >
            {moreActive ? <span className="absolute inset-x-3 top-1 bottom-1 -z-10 rounded-xl bg-primary/10" /> : null}
            <LayoutGridIcon ref={moreIcon.ref} size={22} className="flex items-center justify-center" />
            <span>More</span>
          </button>
        </div>
      </nav>
      <MoreSheet open={moreOpen} onOpenChange={setMoreOpen} />
    </>
  )
}

function MoreSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { signOut, user } = useAuth()
  const { theme, setTheme } = useTheme()
  const { workspace } = useWorkspace()

  const go = (to: string) => {
    onOpenChange(false)
    navigate(to)
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="h-auto max-h-[85dvh] gap-0 rounded-t-2xl pb-safe" showCloseButton={false}>
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-muted-foreground/25" aria-hidden />
        <SheetHeader className="px-5 pt-3 pb-2 text-left">
          <SheetTitle>More</SheetTitle>
          <SheetDescription className="truncate">{workspace?.name ?? user?.email}</SheetDescription>
        </SheetHeader>
        <div className="space-y-4 overflow-y-auto px-3 pb-4">
          <ul className="overflow-hidden rounded-xl border bg-card">
            {MOBILE_MORE.map((key) => {
              const item = NAV_BY_KEY[key]
              const Icon = item.icon
              const active = isActive(item, pathname)
              return (
                <li key={key} className="border-b last:border-b-0">
                  <button
                    type="button"
                    onClick={() => go(item.to)}
                    className={cn(
                      'flex min-h-14 w-full items-center gap-3 px-4 text-left transition-colors active:bg-accent',
                      active && 'bg-primary/5',
                    )}
                  >
                    <span className={cn('flex size-9 items-center justify-center rounded-lg bg-muted', active && 'bg-primary/10 text-primary')}>
                      <Icon size={18} className="flex items-center justify-center" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{item.label}</span>
                      <span className="block truncate text-xs text-muted-foreground">{item.description}</span>
                    </span>
                    <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                  </button>
                </li>
              )
            })}
          </ul>

          <div className="rounded-xl border bg-card p-3">
            <p className="mb-2 px-1 text-xs font-medium text-muted-foreground">Appearance</p>
            <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Theme">
              {THEME_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  role="radio"
                  aria-checked={theme === o.value}
                  onClick={() => setTheme(o.value)}
                  className={cn(
                    'flex min-h-11 items-center justify-center gap-1.5 rounded-lg border text-sm transition-colors',
                    theme === o.value ? 'border-primary/40 bg-primary/10 font-medium text-primary' : 'bg-background text-muted-foreground',
                  )}
                >
                  <o.icon className="size-4" /> {o.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={async () => {
              onOpenChange(false)
              await signOut()
              toast.success('Signed out')
              navigate('/login', { replace: true })
            }}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border bg-card text-sm font-medium text-destructive active:bg-destructive/5"
          >
            <LogOut className="size-4" /> Sign out
          </button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
