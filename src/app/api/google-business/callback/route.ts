import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { canManageAccounts, getSocialContext } from '@/lib/social/auth'
import { ownsProduct } from '@/lib/access'
import { listLocations } from '@/lib/google-business/api'
import { BUSINESS_SCOPE, businessRedirectUri, exchangeBusinessCode, requireConnection, saveConnection } from '@/lib/google-business/connection'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// GET /api/google-business/callback - Google sends the person back here
export async function GET(request: NextRequest) {
  const params = new URL(request.url).searchParams
  const code = params.get('code')
  const state = params.get('state')
  const expected = request.cookies.get('google_business_state')?.value

  const back = (result: string) => {
    const res = NextResponse.redirect(new URL(`/dashboard/google-business?google=${result}`, request.url))
    res.cookies.set('google_business_state', '', { maxAge: 0, path: '/api/google-business' })
    return res
  }

  if (!state || !expected || state !== expected) return back('failed')
  if (params.get('error')) return back('denied')
  if (!code) return back('failed')

  try {
    const ctx = await getSocialContext()
    if (!canManageAccounts(ctx)) return back('forbidden')
    if (!(await ownsProduct(ctx.organizationId, 'search'))) return back('unpaid')

    const tokens = await exchangeBusinessCode(code, businessRedirectUri(request.url))
    // Google lets people untick the permission on its screen
    if (!tokens.scope?.split(' ').includes(BUSINESS_SCOPE)) return back('missing_permission')
    if (!(await saveConnection(ctx.organizationId, tokens))) return back('failed')

    // Most people have one business, so there is nothing to choose. If this fails, the page lists them instead.
    try {
      const row = await requireConnection(ctx.organizationId)
      const locations = row.location ? [] : await listLocations(row)
      if (locations.length === 1) {
        await prisma.googleBusinessConnection.update({ where: { organizationId: ctx.organizationId }, data: { location: locations[0].id } })
      }
    } catch (error) {
      console.error('Google Business: could not list businesses after connecting:', error)
    }
    return back('connected')
  } catch (error) {
    console.error('Google Business callback error:', error)
    return back('failed')
  }
}
