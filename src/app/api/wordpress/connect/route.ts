import crypto from 'crypto'
import { cookies } from 'next/headers'
import { z } from 'zod'
import { findWordPress, WORDPRESS_COOKIE, type WordPressHandover } from '@/lib/articles/wordpress'
import { plannerRoute } from '@/lib/planner/http'
import { websiteAddress } from '@/lib/planner/scan'
import { PlannerError } from '@/lib/planner/service'
import { encryptSecret } from '@/lib/secrets'
import { siteUrl } from '@/lib/site-url'
import { canManageAccounts } from '@/lib/social/auth'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const schema = z.object({ address: websiteAddress, articleId: z.string().max(40).optional() })

// POST /api/wordpress/connect - Find the customer's WordPress and return the address of its "allow this app" page
export async function POST(request: Request) {
  return plannerRoute(async (ctx) => {
    if (!canManageAccounts(ctx)) throw new PlannerError('Only owners and admins can connect a website', 403)
    const { address, articleId } = schema.parse(await request.json())
    const { site, api, authorize } = await findWordPress(address)

    const state = crypto.randomBytes(16).toString('hex')
    const handover: WordPressHandover = { state, organizationId: ctx.organizationId, site, api, articleId }
    const jar = await cookies()
    jar.set(WORDPRESS_COOKIE, encryptSecret(JSON.stringify(handover)), {
      httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', maxAge: 900, path: '/api/wordpress',
    })
    const url = new URL(authorize)
    url.searchParams.set('app_name', 'GrowZen AI')
    url.searchParams.set('app_id', '6f0d8f5e-3c0b-4c55-9d5a-0a4f3b0f7c21')
    url.searchParams.set('success_url', `${await siteUrl()}/api/wordpress/callback?state=${state}`)
    return { url: url.toString() }
  })
}
