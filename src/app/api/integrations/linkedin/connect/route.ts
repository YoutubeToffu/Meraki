import crypto from 'crypto'
import { NextResponse } from 'next/server'
import { getRequiredSession, handleAuthError } from '@/lib/auth-helpers'

export const dynamic = 'force-dynamic'

const LINKEDIN_CLIENT_ID = process.env.LINKEDIN_CLIENT_ID ?? ''
const REDIRECT_URI = `${process.env.NEXT_PUBLIC_APP_URL}/api/integrations/linkedin/callback`

// GET /api/integrations/linkedin/connect — Initiate LinkedIn OAuth
export async function GET(request: Request) {
  try {
    await getRequiredSession('earlier')

    if (!LINKEDIN_CLIENT_ID) {
      console.error('LinkedIn connect is not configured: LINKEDIN_CLIENT_ID is missing')
      return NextResponse.redirect(new URL('/dashboard/integrations?error=not_available', request.url))
    }

    // Sign In with LinkedIn (OpenID Connect) + posting.
    // r_liteprofile / r_emailaddress were retired by LinkedIn in 2023.
    const scopes = ['openid', 'profile', 'email', 'w_member_social'].join(' ')
    const state = crypto.randomBytes(16).toString('hex')

    const authUrl = new URL('https://www.linkedin.com/oauth/v2/authorization')
    authUrl.searchParams.set('response_type', 'code')
    authUrl.searchParams.set('client_id', LINKEDIN_CLIENT_ID)
    authUrl.searchParams.set('redirect_uri', REDIRECT_URI)
    authUrl.searchParams.set('scope', scopes)
    authUrl.searchParams.set('state', state)

    const response = NextResponse.redirect(authUrl.toString())
    response.cookies.set('linkedin_oauth_state', state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 600,
      path: '/',
    })
    return response
  } catch (error) {
    try { return handleAuthError(error) } catch {}
    return NextResponse.json({ error: 'Auth required' }, { status: 401 })
  }
}
