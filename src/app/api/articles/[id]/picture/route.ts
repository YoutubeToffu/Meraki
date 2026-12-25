import { z } from 'zod'
import { changePicture } from '@/lib/articles/service'
import { plannerRoute } from '@/lib/planner/http'
import { PlannerError } from '@/lib/planner/service'
import { canCompose } from '@/lib/social/auth'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

// POST /api/articles/:id/picture - Use one of the customer's photos, or a new AI picture when photoId is null
export async function POST(request: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  return plannerRoute(async (ctx) => {
    if (!canCompose(ctx)) throw new PlannerError('You cannot change this', 403)
    const { photoId } = z.object({ photoId: z.string().nullable() }).parse(await request.json())
    await changePicture(ctx.organizationId, params.id, photoId)
  })
}
