import { prisma } from '@/lib/prisma'
import { plannerRoute } from '@/lib/planner/http'

export const dynamic = 'force-dynamic'

const DAYS = 30

// GET /api/planner/results - What went out in the last 30 days, and what is next
export async function GET() {
  return plannerRoute(async ({ organizationId }) => {
    const since = new Date(Date.now() - DAYS * 24 * 60 * 60 * 1000)
    const [networks, failed, planned, recent] = await Promise.all([
      prisma.socialPostTarget.findMany({
        where: { post: { organizationId }, status: 'PUBLISHED', publishedAt: { gte: since } },
        select: { account: { select: { platform: true } } },
      }),
      prisma.socialPostTarget.count({ where: { status: 'FAILED', post: { organizationId, scheduledAt: { gte: since } } } }),
      prisma.socialPost.count({ where: { organizationId, status: 'SCHEDULED', scheduledAt: { gte: new Date() } } }),
      prisma.socialPostTarget.findMany({
        where: { post: { organizationId }, status: 'PUBLISHED' },
        orderBy: { publishedAt: 'desc' },
        take: 10,
        select: {
          id: true, publishedAt: true, externalUrl: true,
          account: { select: { platform: true } },
          post: { select: { content: true, planItem: { select: { headline: true } } } },
        },
      }),
    ])
    const counts: Record<string, number> = {}
    for (const { account } of networks) counts[account.platform] = (counts[account.platform] ?? 0) + 1
    return {
      published: networks.length,
      failed,
      planned,
      networks: Object.entries(counts).map(([platform, count]) => ({ platform, count })).sort((a, b) => b.count - a.count),
      recent: recent.map((t) => ({
        id: t.id, at: t.publishedAt, url: t.externalUrl, platform: t.account.platform,
        title: t.post.planItem?.headline ?? t.post.content.slice(0, 80),
      })),
    }
  }, 'social')
}
