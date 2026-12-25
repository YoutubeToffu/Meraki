import { NextRequest, NextResponse } from 'next/server'
import { getRequiredSession } from '@/lib/auth-helpers'
import {
  GMAIL_SEND_SCOPE,
  emailFromIdToken,
  exchangeGmailCode,
  gmailRedirectUri,
  saveGmailConnection,
} from '@/lib/gmail'

export const dynamic = 'force-dynamic'

// GET /api/gmail/callback: Google sends the person back here
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const code = searchParams.get('code')
  const state = searchParams.get('state')
  const expectedState = request.cookies.get('gmail_oauth_state')?.value

  const back = (result: string) => {
    const res = NextResponse.redirect(new URL(`/dashboard/settings?section=email&gmail=${result}`, request.url))
    res.cookies.set('gmail_oauth_state', '', { maxAge: 0, path: '/api/gmail' })
    return res
  }

  if (!state || !expectedState || state !== expectedState) return back('failed')
  if (searchParams.get('error')) return back('denied')
  if (!code) return back('failed')

  try {
    const session = await getRequiredSession()
    const user = session.user as { organizationId?: string; role?: string }
    if (!user.organizationId) return back('failed')
    if (user.role !== 'OWNER' && user.role !== 'ADMIN') return back('forbidden')

    const tokens = await exchangeGmailCode(code, gmailRedirectUri(request.url))
    // Google lets people untick the sending permission on its screen
    if (!tokens.scope?.split(' ').includes(GMAIL_SEND_SCOPE)) return back('missing_permission')
    const email = emailFromIdToken(tokens.id_token)
    if (!email || !tokens.refresh_token) return back('failed')

    await saveGmailConnection(user.organizationId, email, tokens)
    return back('connected')
  } catch (error) {
    console.error('Gmail callback error:', error)
    return back('failed')
  }
}
