import type { LucideIcon } from 'lucide-react'
import {
  LayoutDashboard,
  Users,
  Mail,
  Calendar,
  BarChart3,
  Settings,
  Zap,
  FileText,
  Link2,
  Share2,
  Search,
  Radar,
  CalendarDays,
  CreditCard,
} from 'lucide-react'

export interface NavTab {
  name: string
  href: string
}

export interface NavItem {
  name: string
  href: string
  icon: LucideIcon
  /**
   * Pages merged into this menu item. They show as tabs at the top of the page,
   * and the menu item stays highlighted on any of them.
   */
  tabs?: NavTab[]
}

export interface NavSection {
  title?: string
  items: NavItem[]
}

export const navSections: NavSection[] = [
  {
    items: [{ name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard }],
  },
  {
    title: 'Leads',
    items: [
      {
        name: 'Leads',
        href: '/dashboard/leads',
        icon: Users,
        tabs: [
          { name: 'All leads', href: '/dashboard/leads' },
          { name: 'LinkedIn activity', href: '/dashboard/linkedin' },
        ],
      },
      { name: 'Lead Forms', href: '/dashboard/forms', icon: FileText },
      { name: 'Meetings', href: '/dashboard/meetings', icon: Calendar },
    ],
  },
  {
    title: 'Outreach',
    items: [
      {
        name: 'Email Outreach',
        href: '/dashboard/sequences',
        icon: Zap,
        tabs: [
          { name: 'Sequences', href: '/dashboard/sequences' },
          { name: 'One-off campaigns', href: '/dashboard/campaigns' },
          { name: 'AI Autopilot', href: '/dashboard/autopilot' },
        ],
      },
      {
        name: 'Email Templates',
        href: '/dashboard/templates',
        icon: Mail,
        tabs: [
          { name: 'Templates', href: '/dashboard/templates' },
          { name: 'Write with AI', href: '/dashboard/ai' },
        ],
      },
    ],
  },
  {
    title: 'Content & Social',
    items: [
      { name: 'Social Planner', href: '/dashboard/planner', icon: CalendarDays },
      { name: 'Social Publishing', href: '/dashboard/social', icon: Share2 },
      { name: 'Content Intelligence', href: '/dashboard/intelligence', icon: Radar },
    ],
  },
  {
    title: 'Insights',
    items: [
      { name: 'Analytics', href: '/dashboard/analytics', icon: BarChart3 },
      { name: 'Search Console', href: '/dashboard/search-console', icon: Search },
    ],
  },
]

// The whole menu for people who came only for social media
export const simpleNavSections: NavSection[] = [
  {
    items: [
      { name: 'Planner', href: '/dashboard/planner', icon: CalendarDays },
      { name: 'Accounts', href: '/dashboard/accounts', icon: Share2 },
      { name: 'Billing', href: '/dashboard/billing', icon: CreditCard },
    ],
  },
]

export const bottomNavItems: NavItem[] = [
  { name: 'Billing', href: '/dashboard/billing', icon: CreditCard },
  { name: 'Integrations', href: '/dashboard/integrations', icon: Link2 },
  { name: 'Settings', href: '/dashboard/settings', icon: Settings },
]

export function matchesPath(pathname: string, href: string) {
  if (href === '/dashboard') return pathname === '/dashboard'
  return pathname === href || pathname.startsWith(href + '/')
}

export function isItemActive(pathname: string, item: NavItem) {
  if (matchesPath(pathname, item.href)) return true
  return !!item.tabs?.some((t) => matchesPath(pathname, t.href))
}

/** The menu item whose merged tabs include the current page, if any. */
export function findTabGroup(pathname: string): NavItem | undefined {
  for (const section of navSections) {
    for (const item of section.items) {
      if (item.tabs?.some((t) => matchesPath(pathname, t.href))) return item
    }
  }
  return undefined
}
