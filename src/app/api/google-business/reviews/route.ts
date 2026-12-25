import { z } from 'zod'
import { canCompose } from '@/lib/social/auth'
import { plannerRoute } from '@/lib/planner/http'
import { PlannerError } from '@/lib/planner/service'
import { deleteReply, getReview, listReviews, sendReply } from '@/lib/google-business/api'
import { requireBusinessPlan, requireLocation } from '@/lib/google-business/connection'
import { MAX_REPLY_BYTES } from '@/lib/google-business/limits'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const id = z.string().min(1).max(300)

// GET /api/google-business/reviews?page= - Newest first
export async function GET(request: Request) {
  return plannerRoute(async (ctx) => {
    const { row, location } = await requireLocation(ctx.organizationId)
    return listReviews(row, location, new URL(request.url).searchParams.get('page') || undefined)
  })
}

const replySchema = z.object({
  id,
  comment: z.string().trim().min(1, 'Write a reply first')
    .refine((v) => Buffer.byteLength(v) <= MAX_REPLY_BYTES, 'This reply is too long for Google. Please shorten it.'),
  seen: z.object({ review: z.string(), reply: z.string().nullable() }),
})

// PUT /api/google-business/reviews - Send a reply the person has read and approved
export async function PUT(request: Request) {
  return plannerRoute(async (ctx) => {
    if (!canCompose(ctx)) throw new PlannerError('You cannot reply to reviews', 403)
    const input = replySchema.parse(await request.json())
    await requireBusinessPlan(ctx.organizationId)
    const { row, location } = await requireLocation(ctx.organizationId)
    // The reviewer may have changed the review, or a colleague may have answered on Google
    const current = await getReview(row, location, input.id)
    if (current.updatedAt !== input.seen.review || (current.reply?.updatedAt ?? null) !== input.seen.reply) {
      throw new PlannerError('This review or its reply has changed on Google. Refresh the page and check it before you send.', 409)
    }
    await sendReply(row, location, input.id, input.comment)
    return getReview(row, location, input.id)
  })
}

// DELETE /api/google-business/reviews?id= - Remove our reply; the review itself stays
export async function DELETE(request: Request) {
  return plannerRoute(async (ctx) => {
    if (!canCompose(ctx)) throw new PlannerError('You cannot change replies', 403)
    const reviewId = id.parse(new URL(request.url).searchParams.get('id'))
    const { row, location } = await requireLocation(ctx.organizationId)
    await deleteReply(row, location, reviewId)
  })
}
