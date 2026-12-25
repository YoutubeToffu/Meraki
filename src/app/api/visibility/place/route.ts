import { z } from 'zod'
import { canCompose } from '@/lib/social/auth'
import { plannerRoute } from '@/lib/planner/http'
import { PlannerError } from '@/lib/planner/service'
import { searchPlaces } from '@/lib/visibility/service'

export const dynamic = 'force-dynamic'
export const maxDuration = 90

const schema = z.object({ query: z.string().trim().min(3, 'Write your business name and town').max(200) })

// POST /api/visibility/place - Find the business on Google Maps
export async function POST(request: Request) {
  return plannerRoute(async (ctx) => {
    if (!canCompose(ctx)) throw new PlannerError('You cannot run checks', 403)
    return searchPlaces(ctx.organizationId, schema.parse(await request.json()).query)
  })
}
