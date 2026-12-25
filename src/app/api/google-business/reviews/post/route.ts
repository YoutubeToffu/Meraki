import { z } from 'zod'
import { canCompose } from '@/lib/social/auth'
import { plannerRoute } from '@/lib/planner/http'
import { addPost, PlannerError, requireProfile } from '@/lib/planner/service'
import { reviewIdea } from '@/lib/google-business/ai'
import { getReview } from '@/lib/google-business/api'
import { countDraft, requireBusinessPlan, requireLocation } from '@/lib/google-business/connection'
import { MIN_POST_STARS } from '@/lib/google-business/limits'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

// POST /api/google-business/reviews/post - Add a social post about what a happy customer liked. It waits for approval in the planner.
export async function POST(request: Request) {
  return plannerRoute(async (ctx) => {
    if (!canCompose(ctx)) throw new PlannerError('You cannot add posts', 403)
    const { id } = z.object({ id: z.string().min(1).max(300) }).parse(await request.json())
    await requireBusinessPlan(ctx.organizationId)
    await requireProfile(ctx.organizationId)
    const { row, location } = await requireLocation(ctx.organizationId)
    const review = await getReview(row, location, id)
    if (review.stars < MIN_POST_STARS || !review.comment) throw new PlannerError('Choose a good review that has some words in it')
    await countDraft(ctx.organizationId)
    return { day: await addPost(ctx.organizationId, ctx.userId, await reviewIdea(review)) }
  })
}
