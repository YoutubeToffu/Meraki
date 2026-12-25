import { prisma } from '@/lib/prisma'
import { isOwner } from '@/lib/social/auth'
import { processDueSocialPosts } from '@/lib/social/service'
import { plannerRoute } from '@/lib/planner/http'
import { getItem, PlannerError, requirePaid } from '@/lib/planner/service'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

// POST /api/planner/items/:id/publish - Publish an approved post right now, or try a failed one again
export async function POST(_request: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  return plannerRoute(async (ctx) => {
    if (!isOwner(ctx)) throw new PlannerError('Only the owner can publish posts', 403)
    await requirePaid(ctx.organizationId, 'Publishing is part of the paid plan')
    const item = await getItem(ctx.organizationId, params.id)
    if (!['SCHEDULED', 'FAILED', 'PARTIALLY_PUBLISHED'].includes(item.post.status) || !item.post.approvedAt) {
      throw new PlannerError('Approve this post first', 409)
    }
    if (item.post.targets.length === 0) throw new PlannerError('Connect an account first', 409)

    await prisma.$transaction([
      prisma.socialPostTarget.updateMany({
        where: { postId: item.postId, status: 'FAILED' },
        data: { status: 'PENDING', attempts: 0, nextAttemptAt: null, lastError: null },
      }),
      prisma.socialPost.updateMany({
        where: { id: item.postId, status: { in: ['SCHEDULED', 'FAILED', 'PARTIALLY_PUBLISHED'] } },
        data: { status: 'SCHEDULED', scheduledAt: new Date() },
      }),
    ])
    await processDueSocialPosts({ postId: item.postId })
    const { post } = await getItem(ctx.organizationId, params.id)
    return { status: post.status, error: post.targets.find((t) => t.lastError)?.lastError ?? null }
  })
}
