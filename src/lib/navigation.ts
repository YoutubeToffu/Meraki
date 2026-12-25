import type { LucideIcon } from 'lucide-react'
import { areaOf, canOpen, type Access, type ProductId } from '@/lib/products'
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
  LayoutGrid,
  Globe,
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

/** Everything that helps customers be found on Google shares one menu line. A new page needs only a tab here. */
const GET_FOUND_TABS: NavTab[] = [
  { name: 'Blog articles', href: '/dashboard/articles' },
  { name: 'Website check', href: '/dashboard/website-check' },
  { name: 'Where you show up', href: '/dashboard/visibility' },
  // Hidden until Google has approved the app and its keys are set (see next.config.js)
  ...(process.env.HAS_GOOGLE_BUSINESS === 'true' ? [{ name: 'Google profile', href: '/dashboard/google-business' }] : []),
]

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
      { name: 'Get Found on Google', href: '/dashboard/articles', icon: Globe, tabs: GET_FOUND_TABS },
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

export const TOOL_IDS = ['google', 'customers', 'email', 'results'] as const
export type ToolId = (typeof TOOL_IDS)[number]

interface Tool extends NavItem {
  id: ToolId
  /** The product that adds this line, or null when it comes with any of them */
  product: ProductId | null
  tabs: NavTab[]
}

/** The lines products add to the short menu, with their pages as tabs. */
export const TOOLS: Tool[] = [
  { id: 'google', product: 'search', name: 'Get found', href: '/dashboard/articles', icon: Globe, tabs: GET_FOUND_TABS },
  {
    id: 'customers',
    product: 'crm',
    name: 'Customers',
    href: '/dashboard/leads',
    icon: Users,
    tabs: [
      { name: 'Leads', href: '/dashboard/leads' },
      { name: 'Lead forms', href: '/dashboard/forms' },
      { name: 'Meetings', href: '/dashboard/meetings' },
    ],
  },
  {
    id: 'email',
    product: 'crm',
    name: 'Email',
    href: '/dashboard/sequences',
    icon: Mail,
    tabs: [
      { name: 'Follow-up emails', href: '/dashboard/sequences' },
      { name: 'One-off emails', href: '/dashboard/campaigns' },
      { name: 'Templates', href: '/dashboard/templates' },
      { name: 'Write with AI', href: '/dashboard/ai' },
    ],
  },
  {
    id: 'results',
    product: null,
    name: 'Results',
    href: '/dashboard/results',
    icon: BarChart3,
    tabs: [
      { name: 'Social posts', href: '/dashboard/results' },
      { name: 'Leads and emails', href: '/dashboard/analytics' },
      { name: 'Google search', href: '/dashboard/search-console' },
    ],
  },
]

/** Which lines the short menu shows. Accounts made earlier also choose some of the pages they already had. */
export function shortMenu(access: Access, chosen: readonly string[]): ToolId[] {
  return TOOLS.filter((t) => {
    if (access.earlier && chosen.includes(t.id)) return true
    return t.product ? access.owned.includes(t.product) : access.owned.length > 0
  }).map((t) => t.id)
}

/** The tools with only the tabs this workspace may open. */
export function toolItems(access: Access): Tool[] {
  return TOOLS.flatMap((tool) => {
    const tabs = tool.tabs.filter(({ href }) => {
      const area = areaOf(href)
      return !area || canOpen(access, area)
    })
    return tabs.length ? [{ ...tool, tabs, href: tabs[0].href }] : []
  })
}

/** The menu for people who came for social media, plus what they bought. */
export function simpleNavItems(access: Access, lines: readonly ToolId[]): NavItem[] {
  return [
    { name: 'Planner', href: '/dashboard/planner', icon: CalendarDays },
    { name: 'Accounts', href: '/dashboard/accounts', icon: Share2 },
    ...toolItems(access).filter((t) => lines.includes(t.id)),
    { name: 'Billing', href: '/dashboard/billing', icon: CreditCard },
  ]
}

export const moreToolsItem: NavItem = { name: 'More tools', href: '/dashboard/tools', icon: LayoutGrid }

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
export function findTabGroup(pathname: string, items: NavItem[] = navSections.flatMap((s) => s.items)): NavItem | undefined {
  return items.find((item) => item.tabs?.some((t) => matchesPath(pathname, t.href)))
}
