import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { canCompose } from '@/lib/social/auth'
import { plannerRoute } from '@/lib/planner/http'
import { PlannerError } from '@/lib/planner/service'
import { writeReply } from '@/lib/google-business/ai'
import { getLocation, getReview } from '@/lib/google-business/api'
import { countDraft, requireBusinessPlan, requireLocation } from '@/lib/google-business/connection'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// POST /api/google-business/reviews/draft - Write a reply for the person to check. Nothing is sent to Google.
export async function POST(request: Request) {
  return plannerRoute(async (ctx) => {
    if (!canCompose(ctx)) throw new PlannerError('You cannot reply to reviews', 403)
    const { id } = z.object({ id: z.string().min(1).max(300) }).parse(await request.json())
    await requireBusinessPlan(ctx.organizationId)
    const { row, location } = await requireLocation(ctx.organizationId)
    const [review, business, profile] = await Promise.all([
      getReview(row, location, id),
      getLocation(row, location),
      prisma.businessProfile.findUnique({ where: { organizationId: ctx.organizationId } }),
    ])
    await countDraft(ctx.organizationId)
    return { text: await writeReply(profile, business.title, review) }
  })
}
