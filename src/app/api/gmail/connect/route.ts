import crypto from 'crypto'
import { NextResponse } from 'next/server'
import { getRequiredSession, handleAuthError } from '@/lib/auth-helpers'
import { buildGmailAuthUrl, gmailRedirectUri, isGmailAvailable } from '@/lib/gmail'

export const dynamic = 'force-dynamic'

// GET /api/gmail/connect: send the person to Google to allow sending
export async function GET(request: Request) {
  try {
    const session = await getRequiredSession()
    const { role } = session.user as { role?: string }
    const back = (result: string) =>
      NextResponse.redirect(new URL(`/dashboard/settings?section=email&gmail=${result}`, request.url))

    if (role !== 'OWNER' && role !== 'ADMIN') return back('forbidden')
    if (!isGmailAvailable()) {
      console.error('Gmail connect is not configured: GMAIL_CLIENT_ID or GMAIL_CLIENT_SECRET is missing')
      return back('unavailable')
    }

    const state = crypto.randomBytes(16).toString('hex')
    const response = NextResponse.redirect(buildGmailAuthUrl(state, gmailRedirectUri(request.url)))
    response.cookies.set('gmail_oauth_state', state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 600,
      path: '/api/gmail',
    })
    return response
  } catch (error) {
    try { return handleAuthError(error) } catch {}
    console.error('Gmail connect error:', error)
    return NextResponse.json({ error: 'Failed to start connection' }, { status: 500 })
  }
}
