import { z } from 'zod'
import { canCompose } from '@/lib/social/auth'
import { plannerRoute } from '@/lib/planner/http'
import { websiteAddress } from '@/lib/planner/scan'
import { PlannerError } from '@/lib/planner/service'
import { getVisibility, runAiCheck, runMapsCheck, runWebsiteCheck } from '@/lib/visibility/service'

export const dynamic = 'force-dynamic'
export const maxDuration = 180

const schema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('WEBSITE'), url: websiteAddress }),
  z.object({ kind: z.literal('AI') }),
  z.object({
    kind: z.literal('MAPS'),
    placeId: z.string().min(1).max(200),
    term: z.string().trim().min(2, 'Write what customers search for').max(80),
  }),
])

// GET /api/visibility - The latest checks, and the ones before them to compare with
export async function GET() {
  return plannerRoute((ctx) => getVisibility(ctx.organizationId, canCompose(ctx)))
}

// POST /api/visibility - Run one check now
export async function POST(request: Request) {
  return plannerRoute(async (ctx) => {
    if (!canCompose(ctx)) throw new PlannerError('You cannot run checks', 403)
    const input = schema.parse(await request.json())
    if (input.kind === 'WEBSITE') await runWebsiteCheck(ctx.organizationId, input.url)
    else if (input.kind === 'AI') await runAiCheck(ctx.organizationId)
    else await runMapsCheck(ctx.organizationId, input.placeId, input.term)
  })
}
