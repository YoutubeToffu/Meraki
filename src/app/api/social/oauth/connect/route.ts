import crypto from 'crypto'
import { NextResponse } from 'next/server'
import { handleAuthError } from '@/lib/auth-helpers'
import { encryptSecret } from '@/lib/email-config'
import { isSocialPlatform, PLATFORM_SPECS } from '@/lib/social/platforms'
import { canManageAccounts, forbidden, getSocialContext } from '@/lib/social/auth'
import { isConfigured, OAUTH_COOKIE, pkcePair, providerFor, redirectUriFor } from '@/lib/social/oauth'

export const dynamic = 'force-dynamic'

// GET /api/social/oauth/connect?platform=INSTAGRAM - send the user to the platform's login/consent screen
export async function GET(request: Request) {
  try {
    const ctx = await getSocialContext()
    if (!canManageAccounts(ctx)) return forbidden('Only owners and admins can connect accounts')

    const { searchParams } = new URL(request.url)
    const platform = searchParams.get('platform') ?? ''
    if (!isSocialPlatform(platform)) {
      return NextResponse.json({ error: 'Unknown platform' }, { status: 400 })
    }
    const provider = providerFor(platform)
    if (!provider) {
      return NextResponse.json(
        { error: `${PLATFORM_SPECS[platform].label} does not support one-click connect` },
        { status: 400 },
      )
    }
    if (!isConfigured(provider)) {
      return NextResponse.json(
        { error: `${provider.label} connect is not set up yet. Add the developer app keys to the server environment.` },
        { status: 503 },
      )
    }

    const state = crypto.randomBytes(16).toString('hex')
    const pkce = provider.usesPkce ? pkcePair() : null
    const response = NextResponse.redirect(
      provider.authorizeUrl({
        platform,
        state,
        redirectUri: redirectUriFor(provider.id),
        codeChallenge: pkce?.challenge,
      }),
    )
    // State, target platform, org and PKCE verifier travel in an encrypted, short-lived cookie
    response.cookies.set(
      OAUTH_COOKIE,
      encryptSecret(
        JSON.stringify({
          state,
          provider: provider.id,
          platform,
          organizationId: ctx.organizationId,
          from: searchParams.get('from') === 'planner' ? 'planner' : undefined,
          verifier: pkce?.verifier,
        }),
      ),
      {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 600,
        path: '/api/social/oauth',
      },
    )
    return response
  } catch (error) {
    try { return handleAuthError(error) } catch {}
    console.error('Social connect error:', error)
    return NextResponse.json({ error: 'Failed to start connection' }, { status: 500 })
  }
}
