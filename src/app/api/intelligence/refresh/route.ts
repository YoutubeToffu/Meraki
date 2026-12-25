import { NextResponse } from 'next/server'
import { timingSafeEqual } from 'crypto'
import { handleAuthError } from '@/lib/auth-helpers'
import { canCompose, forbidden, getSocialContext } from '@/lib/social/auth'
import { refreshSources } from '@/lib/intelligence/service'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

function validCronSecret(request: Request): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret) return false
  const header = request.headers.get('authorization') || ''
  const a = Buffer.from(header)
  const b = Buffer.from(`Bearer ${secret}`)
  return a.length === b.length && timingSafeEqual(a, b)
}

// Cron (Bearer CRON_SECRET) refreshes every org; a signed-in user refreshes their own org.
async function handle(request: Request) {
  try {
    if (validCronSecret(request)) {
      return NextResponse.json({ data: await refreshSources() })
    }
    const ctx = await getSocialContext('earlier')
    if (!canCompose(ctx)) return forbidden()
    return NextResponse.json({ data: await refreshSources({ organizationId: ctx.organizationId }) })
  } catch (error) {
    try { return handleAuthError(error) } catch {}
    console.error('Error refreshing feeds:', error)
    return NextResponse.json({ error: 'Failed to refresh feeds' }, { status: 500 })
  }
}

export const GET = handle
export const POST = handle
