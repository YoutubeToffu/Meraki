import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { accessOf, accessSelect } from '@/lib/access'
import { addOwnIdea, FREE_ARTICLES, isBusy, wordPressAccounts } from '@/lib/articles/service'
import { blogPath } from '@/lib/articles/hosted'
import { isCheckoutOpen } from '@/lib/billing'
import { searchRoute } from '@/lib/planner/http'
import { PlannerError } from '@/lib/planner/service'
import { canCompose } from '@/lib/social/auth'

export const dynamic = 'force-dynamic'

// GET /api/articles - Everything the articles page shows
export async function GET() {
  return searchRoute(async ({ organizationId, role }) => {
    const [organization, profile, articles, written, accounts, photos] = await Promise.all([
      prisma.organization.findUniqueOrThrow({ where: { id: organizationId }, select: { ...accessSelect, name: true, slug: true } }),
      prisma.businessProfile.findUnique({ where: { organizationId } }),
      prisma.article.findMany({
        where: { organizationId, status: { not: 'REMOVED' } },
        select: {
          id: true, status: true, keyword: true, title: true, summary: true, slug: true, imageId: true,
          startedAt: true, publishAt: true, site: true, url: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.article.count({ where: { organizationId, writtenAt: { not: null } } }),
      wordPressAccounts(organizationId),
      prisma.mediaAsset.findMany({ where: { organizationId, kind: 'PHOTO' }, select: { id: true }, orderBy: { createdAt: 'desc' } }),
    ])
    return {
      role,
      organizationName: organization.name,
      profile,
      paid: accessOf(organization).owned.includes('search'),
      freeLeft: Math.max(0, FREE_ARTICLES - written),
      checkoutOpen: isCheckoutOpen('search'),
      blogPath: blogPath(organization.slug),
      articles: articles.map(({ startedAt, ...a }) => ({
        ...a,
        busy: isBusy({ startedAt }),
        url: a.site || a.status !== 'PUBLISHED' ? a.url : blogPath(organization.slug, a.slug),
      })),
      wordpress: accounts.map((a) => ({ id: a.id, site: a.externalId })),
      photoIds: photos.map((p) => p.id),
    }
  })
}

// POST /api/articles - Add the customer's own topic
export async function POST(request: Request) {
  return searchRoute(async (ctx) => {
    if (!canCompose(ctx)) throw new PlannerError('You cannot change this', 403)
    const { title } = z
      .object({ title: z.string().trim().min(5, 'Write a few words about the topic').max(110, 'Keep the topic under 110 characters') })
      .parse(await request.json())
    return addOwnIdea(ctx.organizationId, title)
  })
}
