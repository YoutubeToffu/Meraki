import crypto from 'crypto'
import { NextResponse } from 'next/server'
import { getRequiredSession, handleAuthError } from '@/lib/auth-helpers'
import { buildAuthUrl, isGscConfigured } from '@/lib/gsc'

export const dynamic = 'force-dynamic'

// GET /api/gsc/connect — start Google OAuth for Search Console
export async function GET(request: Request) {
  try {
    await getRequiredSession('search')

    if (!isGscConfigured()) {
      console.error('Search Console connect is not configured: GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET is missing')
      return NextResponse.redirect(new URL('/dashboard/search-console', request.url))
    }

    const state = crypto.randomBytes(16).toString('hex')
    const response = NextResponse.redirect(buildAuthUrl(state))
    response.cookies.set('gsc_oauth_state', state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 600,
      path: '/',
    })
    return response
  } catch (error) {
    try { return handleAuthError(error) } catch {}
    console.error('GSC connect error:', error)
    return NextResponse.json({ error: 'Failed to start connection' }, { status: 500 })
  }
}
