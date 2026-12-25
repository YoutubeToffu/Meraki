import { getSession } from '@/lib/auth-helpers'

/** True for the people who run GrowZen AI, listed by sign-in email in SITE_OWNER_EMAILS. Customers are never on it. */
export async function isSiteOwner(): Promise<boolean> {
  const owners = (process.env.SITE_OWNER_EMAILS || '').toLowerCase().split(',').map((e) => e.trim()).filter(Boolean)
  if (owners.length === 0) return false
  const email = (await getSession())?.user?.email?.toLowerCase()
  return !!email && owners.includes(email)
}
