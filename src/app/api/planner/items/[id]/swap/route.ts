import { canCompose } from '@/lib/social/auth'
import { plannerRoute } from '@/lib/planner/http'
import { PlannerError, swapItem } from '@/lib/planner/service'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

// POST /api/planner/items/:id/swap - A different idea for the same day
export async function POST(_request: Request, { params }: { params: { id: string } }) {
  return plannerRoute(async (ctx) => {
    if (!canCompose(ctx)) throw new PlannerError('You cannot change this', 403)
    await swapItem(ctx.organizationId, ctx.userId, params.id)
  })
}
