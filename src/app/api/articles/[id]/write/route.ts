import { writeIdea } from '@/lib/articles/service'
import { plannerRoute } from '@/lib/planner/http'
import { PlannerError } from '@/lib/planner/service'
import { canCompose } from '@/lib/social/auth'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

// POST /api/articles/:id/write - Write the article and make its picture
export async function POST(_request: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  return plannerRoute(async (ctx) => {
    if (!canCompose(ctx)) throw new PlannerError('You cannot change this', 403)
    await writeIdea(ctx.organizationId, params.id)
  })
}
