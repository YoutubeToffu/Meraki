import { prisma } from '@/lib/prisma'
import { isCheckoutOpen } from '@/lib/billing'
import { isPlannerPostingOn } from '@/lib/cron-auth'
import { canCompose } from '@/lib/social/auth'
import { oauthPlatforms } from '@/lib/social/oauth'
import { plannerRoute } from '@/lib/planner/http'
import { readIdeas } from '@/lib/planner/ai'
import { chooseAccounts, FREE_POSTS, generatePlan, planItemInclude, PlannerError, syncTargets } from '@/lib/planner/service'
import { localDay } from '@/lib/planner/schedule'
import { isPlannerPlatform } from '@/lib/planner/platforms'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

const HISTORY_DAYS = 31

// GET /api/planner/plan - Everything the planner page shows
export async function GET() {
  return plannerRoute(async ({ organizationId, role }) => {
    await syncTargets(organizationId)
    const since = new Date(Date.now() - HISTORY_DAYS * 24 * 60 * 60 * 1000)
    const [profile, latest, latestReady, items, accounts, photos, organization] = await Promise.all([
      prisma.businessProfile.findUnique({ where: { organizationId } }),
      prisma.contentPlan.findFirst({ where: { organizationId }, orderBy: { createdAt: 'desc' } }),
      prisma.contentPlan.findFirst({ where: { organizationId, status: 'READY' }, orderBy: { createdAt: 'desc' } }),
      prisma.planItem.findMany({
        where: { plan: { organizationId }, post: { scheduledAt: { gte: since } } },
        include: planItemInclude,
        orderBy: { post: { scheduledAt: 'asc' } },
      }),
      prisma.socialAccount.findMany({
        where: { organizationId },
        select: { id: true, platform: true, displayName: true, status: true },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.mediaAsset.findMany({
        where: { organizationId, kind: 'PHOTO' },
        select: { id: true },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.organization.findUnique({ where: { id: organizationId }, select: { name: true, plan: true } }),
    ])
    const cards = await prisma.mediaAsset.findMany({
      where: { organizationId, id: { in: items.flatMap((i) => (i.cardId ? [i.cardId] : [])) } },
      select: { id: true, spec: true },
    })
    const specs = new Map(cards.map((c) => [c.id, c.spec]))
    const mine = accounts.filter((a) => isPlannerPlatform(a.platform))
    const paid = !!organization && organization.plan !== 'FREE'
    const today = localDay(new Date(), profile?.timezone ?? 'UTC')
    return {
      role,
      organizationName: organization?.name ?? '',
      profile,
      paid,
      freePosts: FREE_POSTS,
      checkoutOpen: isCheckoutOpen('social'),
      hasPlan: latestReady !== null,
      // Once paid, a topic whose day has passed can no longer be written
      topics: readIdeas(latestReady?.ideas).filter((i) => !paid || i.day > today).map(({ day, theme, headline }) => ({ day, theme, headline })),
      generating:
        latest?.status === 'GENERATING' && Date.now() - latest.createdAt.getTime() < 6 * 60 * 1000,
      items: items.map((i) => ({
        ...i,
        card: i.cardId ? specs.get(i.cardId) ?? null : null,
        // Changes whenever the picture may have, so browsers never show an old copy
        pictureVersion: `${i.post.updatedAt.getTime()}-${profile?.updatedAt.getTime() ?? 0}`,
      })),
      accounts: mine,
      chosenAccounts: Object.fromEntries(
        Object.entries(chooseAccounts(mine, profile?.accountIds ?? [])).map(([p, a]) => [p, a.id]),
      ),
      connectable: oauthPlatforms().filter(isPlannerPlatform),
      photoIds: photos.map((p) => p.id),
      automaticPublishing: isPlannerPostingOn(),
    }
  })
}

// POST /api/planner/plan - Write posts for the free days in the next 30
export async function POST() {
  return plannerRoute(async (ctx) => {
    if (!canCompose(ctx)) throw new PlannerError('You cannot change this', 403)
    await generatePlan(ctx.organizationId, ctx.userId)
  })
}
