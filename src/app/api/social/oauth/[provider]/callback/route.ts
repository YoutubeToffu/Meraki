import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { decryptSecret, encryptSecret } from '@/lib/email-config'
import { syncTargetsQuietly } from '@/lib/planner/service'
import { canManageAccounts, getSocialContext } from '@/lib/social/auth'
import { APP_URL, isProviderId, OAUTH_COOKIE, PROVIDERS, redirectUriFor } from '@/lib/social/oauth'

export const dynamic = 'force-dynamic'

const PAGE = `${APP_URL}/dashboard/social`

// GET /api/social/oauth/:provider/callback - platform redirects back here after the user approves
export async function GET(request: NextRequest, props: { params: Promise<{ provider: string }> }) {
  const params = await props.params
  const { searchParams } = new URL(request.url)

  let page = `${PAGE}?tab=accounts&`
  const done = (query: Record<string, string>) => {
    const res = NextResponse.redirect(`${page}${new URLSearchParams(query)}`)
    res.cookies.set(OAUTH_COOKIE, '', { maxAge: 0, path: '/api/social/oauth' })
    return res
  }

  let saved: { state: string; provider: string; platform: string; organizationId: string; verifier?: string; from?: string }
  try {
    const raw = request.cookies.get(OAUTH_COOKIE)?.value
    if (!raw) return done({ connectError: 'Connection timed out. Please try again.' })
    saved = JSON.parse(decryptSecret(raw))
  } catch {
    return done({ connectError: 'Connection could not be verified. Please try again.' })
  }

  if (saved.from === 'planner') page = `${APP_URL}/dashboard/planner?`

  const state = searchParams.get('state')
  if (!state || state !== saved.state || saved.provider !== params.provider || !isProviderId(params.provider)) {
    return done({ connectError: 'Connection could not be verified. Please try again.' })
  }
  if (searchParams.get('error')) {
    return done({ connectError: 'Access was not granted.' })
  }
  const code = searchParams.get('code')
  if (!code) return done({ connectError: 'No authorization code was returned.' })

  const provider = PROVIDERS[params.provider]
  try {
    const ctx = await getSocialContext()
    if (ctx.organizationId !== saved.organizationId || !canManageAccounts(ctx)) {
      return done({ connectError: 'You are not allowed to connect accounts for this workspace.' })
    }

    const tokens = await provider.exchange({
      code,
      redirectUri: redirectUriFor(provider.id),
      codeVerifier: saved.verifier,
    })
    const accounts = await provider.discover(tokens, saved.platform as any)
    if (accounts.length === 0) {
      const hint =
        saved.platform === 'INSTAGRAM'
          ? 'No Instagram Business or Creator account linked to a Facebook Page was found.'
          : saved.platform === 'FACEBOOK'
            ? 'No Facebook Pages were shared. Choose at least one Page on the Facebook screen.'
            : 'No accounts were found.'
      return done({ connectError: hint })
    }

    for (const a of accounts) {
      const fields = {
        displayName: a.displayName.slice(0, 100),
        accessTokenEnc: encryptSecret(a.tokens.accessToken),
        refreshTokenEnc: a.tokens.refreshToken ? encryptSecret(a.tokens.refreshToken) : null,
        expiresAt: a.tokens.expiresAt ?? null,
        status: 'CONNECTED' as const,
        lastError: null,
        metadata: { ...(a.metadata ?? {}), connectedVia: 'oauth' },
      }
      await prisma.socialAccount.upsert({
        where: {
          organizationId_platform_externalId: {
            organizationId: ctx.organizationId,
            platform: a.platform,
            externalId: a.externalId,
          },
        },
        create: { ...fields, platform: a.platform, externalId: a.externalId, organizationId: ctx.organizationId },
        update: fields,
      })
    }
    await syncTargetsQuietly(ctx.organizationId)
    return done({ connected: String(accounts.length) })
  } catch (err) {
    console.error(`Social OAuth callback failed (${params.provider}):`, err)
    return done({ connectError: `${provider.label} connection failed. Please try again.` })
  }
}
