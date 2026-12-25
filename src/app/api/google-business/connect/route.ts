import crypto from 'crypto'
import { NextResponse } from 'next/server'
import { AuthError } from '@/lib/auth-helpers'
import { canManageAccounts, getSocialContext } from '@/lib/social/auth'
import { ownsProduct } from '@/lib/access'
import { businessAuthUrl, businessRedirectUri, isBusinessAvailable } from '@/lib/google-business/connection'

export const dynamic = 'force-dynamic'

// GET /api/google-business/connect - Send the person to Google to allow access
export async function GET(request: Request) {
  const back = (result: string) => NextResponse.redirect(new URL(`/dashboard/google-business?google=${result}`, request.url))
  try {
    const ctx = await getSocialContext()
    if (!canManageAccounts(ctx)) return back('forbidden')
    if (!isBusinessAvailable()) return back('unavailable')
    if (!(await ownsProduct(ctx.organizationId, 'search'))) return back('unpaid')

    const state = crypto.randomBytes(16).toString('hex')
    const response = NextResponse.redirect(businessAuthUrl(state, businessRedirectUri(request.url)))
    response.cookies.set('google_business_state', state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 600,
      path: '/api/google-business',
    })
    return response
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.redirect(new URL('/auth/login', request.url))
    console.error('Google Business connect error:', error)
    return back('failed')
  }
}
