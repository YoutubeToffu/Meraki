import type { ProductId } from '@/lib/products'

// The pages behind the buttons on the home page: one for each thing a business owner may want.
export const GROW_IDS = ['posts', 'visibility', 'automation', 'customers', 'plan'] as const
export type GrowId = (typeof GROW_IDS)[number]

export const GROW: Record<GrowId, { href: string; goal: string; text: string }> = {
  posts: { href: '/grow', goal: 'Never wonder what to post', text: 'A month of social posts, written for you' },
  visibility: { href: '/grow/visibility', goal: 'Be found by more people', text: 'Show up on Google and in ChatGPT' },
  automation: { href: '/grow/automation', goal: 'Stop losing inquiries', text: 'Every inquiry saved and followed up' },
  customers: { href: '/grow/customers', goal: 'Bring customers back', text: 'Reviews, emails and posts that keep you in mind' },
  plan: { href: '/grow/plan', goal: 'Not sure where to start', text: 'Find the one thing to fix first' },
}

/** What the contact form offers, and which choice a link such as /contact?about=search fills in. */
export const CONTACT_TOPICS = {
  social: 'Social Planner',
  search: 'Get found on Google',
  crm: 'Customers and email',
  plan: 'A plan for my business',
} as const satisfies Record<ProductId | 'plan', string>
export type ContactTopic = keyof typeof CONTACT_TOPICS

export const contactAbout = (topic: ContactTopic) => `/contact?about=${topic}`
