import { addIdeas } from '@/lib/articles/service'
import { plannerRoute } from '@/lib/planner/http'
import { PlannerError } from '@/lib/planner/service'
import { canCompose } from '@/lib/social/auth'

export const dynamic = 'force-dynamic'
export const maxDuration = 90

// POST /api/articles/ideas - Suggest topics from the business details
export async function POST() {
  return plannerRoute(async (ctx) => {
    if (!canCompose(ctx)) throw new PlannerError('You cannot change this', 403)
    await addIdeas(ctx.organizationId)
  })
}
