import {
  FileTextIcon,
  HomeIcon,
  MessageCircleMoreIcon,
  SendIcon,
  SettingsIcon,
  UsersIcon,
  WorkflowIcon,
  type AnimatedIconComponent,
} from '@/components/animated-icons'

export type NavItem = {
  key: 'dashboard' | 'inbox' | 'contacts' | 'campaigns' | 'templates' | 'automations' | 'settings'
  label: string
  to: string
  icon: AnimatedIconComponent
  /** exact match for active state (dashboard) */
  end?: boolean
  /** shows the unread-conversations badge */
  badge?: 'inbox'
  description: string
}

export const NAV_ITEMS: NavItem[] = [
  { key: 'dashboard', label: 'Dashboard', to: '/', icon: HomeIcon, end: true, description: 'Overview & KPIs' },
  { key: 'inbox', label: 'Inbox', to: '/inbox', icon: MessageCircleMoreIcon, badge: 'inbox', description: 'Conversations' },
  { key: 'contacts', label: 'Contacts', to: '/contacts', icon: UsersIcon, description: 'Audience & tags' },
  { key: 'campaigns', label: 'Campaigns', to: '/campaigns', icon: SendIcon, description: 'Broadcasts' },
  { key: 'templates', label: 'Templates', to: '/templates', icon: FileTextIcon, description: 'Approved messages' },
  { key: 'automations', label: 'Automations', to: '/automations', icon: WorkflowIcon, description: 'Auto-replies & keywords' },
  { key: 'settings', label: 'Settings', to: '/settings', icon: SettingsIcon, description: 'Number, workspace, profile' },
]

export const NAV_BY_KEY = Object.fromEntries(NAV_ITEMS.map((i) => [i.key, i])) as Record<NavItem['key'], NavItem>

/** Mobile bottom tab bar (the rest lives in the "More" sheet). */
export const MOBILE_TABS: NavItem['key'][] = ['dashboard', 'inbox', 'campaigns', 'contacts']
export const MOBILE_MORE: NavItem['key'][] = ['templates', 'automations', 'settings']

/** Route `handle` shape — used for the top-bar title, breadcrumbs and document.title. */
export type RouteHandle = {
  title: string
  /** parent crumb, e.g. { title: 'Campaigns', to: '/campaigns' } */
  parent?: { title: string; to: string }
  /** page manages its own full-height layout (no padding/max-width; main is a fixed-height flex column) — e.g. inbox */
  fullBleed?: boolean
  /** hide the mobile bottom tab bar (e.g. full-screen chat thread on phones) */
  hideMobileTabBar?: boolean
}
