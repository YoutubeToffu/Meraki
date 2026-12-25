import { headers } from 'next/headers'
import { APP_URL } from '@/lib/social/oauth'

// Where other services send people back to. Preview sites share the live site's settings, so they use their own address.
export function siteUrl(): string {
  const host = headers().get('host')
  return process.env.VERCEL_ENV === 'preview' && host ? `https://${host}` : APP_URL
}
