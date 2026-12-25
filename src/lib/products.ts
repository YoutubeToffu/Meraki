// What GrowZen AI sells. Each product is one monthly payment, bought and cancelled on its own.
// Changing a price here changes it on every page and at checkout. People who already pay keep their old price.

export const CURRENCY = 'usd'

export const PRODUCT_IDS = ['social', 'search', 'crm'] as const
export type ProductId = (typeof PRODUCT_IDS)[number]

export interface Product {
  id: ProductId
  name: string
  cents: number
  description: string
  included: string[]
  href: string // where it starts
}

export const PRODUCTS: Record<ProductId, Product> = {
  social: {
    id: 'social',
    name: 'Social Planner',
    cents: 3900,
    description: 'A month of posts for your business, written with pictures and ready to approve.',
    included: ['A new 30-day plan each month', 'Every post written, with its picture', 'Connect Facebook, Instagram and more', 'Change or approve every post before it goes out'],
    href: '/dashboard/planner',
  },
  search: {
    id: 'search',
    name: 'Get found on Google',
    cents: 7900,
    description: 'Help more people find you when they search on Google or ask ChatGPT.',
    included: ['Blog articles written and published for you', 'Website checks, with what to fix', 'See what ChatGPT says about you'],
    href: '/dashboard/articles',
  },
  crm: {
    id: 'crm',
    name: 'Customers and email',
    cents: 4900,
    description: 'Keep track of possible customers and stay in touch with them.',
    included: ['A list of your leads', 'Forms that collect new ones', 'Meetings', 'Follow-up emails you write once'],
    href: '/dashboard/leads',
  },
}

export const isProductId = (value: string): value is ProductId => (PRODUCT_IDS as readonly string[]).includes(value)
export const priceLabel = (id: ProductId) => `$${PRODUCTS[id].cents / 100}`

/**
 * Who may open a page or its API: owners of a product, anyone who may try the free part of
 * "Get found on Google" once it is on sale, or only accounts made before products were sold one by one.
 */
export type Area = ProductId | 'search-trial' | 'earlier'

export interface Access {
  /** Made before products were sold one by one, so it keeps everything it had */
  earlier: boolean
  owned: ProductId[]
  onSale: ProductId[]
}

export function canOpen(access: Access, area: Area): boolean {
  if (access.earlier) return true
  if (area === 'earlier') return false
  if (area === 'search-trial') return access.owned.includes('search') || access.onSale.includes('search')
  return access.owned.includes(area)
}

const PAGE_AREAS: [string, Area][] = [
  ['/dashboard/results', 'social'],
  ['/dashboard/articles', 'search-trial'],
  ['/dashboard/website-check', 'search-trial'],
  ['/dashboard/visibility', 'search-trial'],
  ['/dashboard/google-business', 'search-trial'],
  ['/dashboard/search-console', 'search'],
  ['/dashboard/leads', 'crm'],
  ['/dashboard/forms', 'crm'],
  ['/dashboard/meetings', 'crm'],
  ['/dashboard/linkedin', 'crm'],
  ['/dashboard/sequences', 'crm'],
  ['/dashboard/campaigns', 'crm'],
  ['/dashboard/autopilot', 'crm'],
  ['/dashboard/templates', 'crm'],
  ['/dashboard/ai', 'crm'],
  ['/dashboard/analytics', 'crm'],
  ['/dashboard/social', 'earlier'],
  ['/dashboard/intelligence', 'earlier'],
  ['/dashboard/integrations', 'earlier'],
  ['/dashboard/onboarding', 'earlier'],
]

/** The area a page belongs to, or null when everyone may open it. */
export const areaOf = (pathname: string): Area | null =>
  PAGE_AREAS.find(([page]) => pathname === page || pathname.startsWith(`${page}/`))?.[1] ?? null

export const productOf = (area: Area): ProductId | null => (area === 'search-trial' ? 'search' : area === 'earlier' ? null : area)
