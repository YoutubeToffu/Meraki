import { z } from 'zod'
import { isOwner } from '@/lib/social/auth'
import { plannerRoute } from '@/lib/planner/http'
import { approveItems, PlannerError } from '@/lib/planner/service'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const schema = z.object({ ids: z.union([z.literal('all'), z.array(z.string()).min(1).max(60)]) })

// POST /api/planner/approve - Approve some or all planned posts
export async function POST(request: Request) {
  return plannerRoute(async (ctx) => {
    if (!isOwner(ctx)) throw new PlannerError('Only the owner can approve posts', 403)
    const { ids } = schema.parse(await request.json())
    return approveItems(ctx.organizationId, ctx.userId, ids)
  })
}
