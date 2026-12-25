import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { canPublish, WORDPRESS_COOKIE, type WordPressHandover } from '@/lib/articles/wordpress'
import { PlannerError } from '@/lib/planner/service'
import { decryptSecret, encryptSecret } from '@/lib/secrets'
import { siteUrl } from '@/lib/site-url'
import { canManageAccounts, getSocialContext } from '@/lib/social/auth'
import { WebsiteError } from '@/lib/website'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// GET /api/wordpress/callback - WordPress sends the customer back here after they press "Yes, I approve"
export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams
  let page = '/dashboard/articles'
  const done = async (result: Record<string, string>) => {
    const res = NextResponse.redirect(`${await siteUrl()}${page}?${new URLSearchParams(result)}`)
    res.cookies.set(WORDPRESS_COOKIE, '', { maxAge: 0, path: '/api/wordpress' })
    // The address of this page holds the new password
    res.headers.set('Referrer-Policy', 'no-referrer')
    res.headers.set('Cache-Control', 'no-store')
    return res
  }

  let saved: WordPressHandover
  try {
    saved = JSON.parse(decryptSecret(request.cookies.get(WORDPRESS_COOKIE)?.value || ''))
  } catch {
    return done({ connectError: 'Connecting took too long. Please try again.' })
  }
  if (saved.articleId) page = `/dashboard/articles/${encodeURIComponent(saved.articleId)}`
  if (query.get('state') !== saved.state) return done({ connectError: 'We could not check that connection. Please try again.' })
  const username = query.get('user_login')
  const password = query.get('password')
  if (query.get('success') === 'false' || !username || !password) return done({ connectError: 'WordPress was not connected, because access was not approved.' })

  try {
    const ctx = await getSocialContext()
    if (ctx.organizationId !== saved.organizationId || !canManageAccounts(ctx)) {
      return done({ connectError: 'You are not allowed to connect a website for this workspace.' })
    }
    if (!(await canPublish({ api: saved.api, username, password }))) {
      return done({ connectError: 'That WordPress user cannot publish articles. Sign in to WordPress as an Administrator, Editor or Author.' })
    }
    const key = { organizationId: ctx.organizationId, platform: 'WORDPRESS' as const, externalId: saved.site }
    const fields = {
      displayName: new URL(saved.site).host.slice(0, 100),
      accessTokenEnc: encryptSecret(password),
      status: 'CONNECTED' as const,
      lastError: null,
      metadata: { username, api: saved.api },
    }
    await prisma.socialAccount.upsert({
      where: { organizationId_platform_externalId: key },
      create: { ...key, ...fields },
      update: fields,
    })
    return done({ connected: saved.site })
  } catch (err) {
    if (err instanceof PlannerError || err instanceof WebsiteError) return done({ connectError: err.message })
    console.error('WordPress could not be connected:', err)
    return done({ connectError: 'WordPress could not be connected. Please try again.' })
  }
}
