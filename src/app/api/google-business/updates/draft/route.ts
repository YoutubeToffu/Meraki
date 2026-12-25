import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { canCompose } from '@/lib/social/auth'
import { plannerRoute } from '@/lib/planner/http'
import { PlannerError } from '@/lib/planner/service'
import { writeUpdate } from '@/lib/google-business/ai'
import { getLocation } from '@/lib/google-business/api'
import { countDraft, requireBusinessPlan, requireLocation } from '@/lib/google-business/connection'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// POST /api/google-business/updates/draft - Write an update for the person to check. Nothing is published.
export async function POST(request: Request) {
  return plannerRoute(async (ctx) => {
    if (!canCompose(ctx)) throw new PlannerError('You cannot write updates', 403)
    const { topic } = z.object({ topic: z.string().trim().max(1500) }).parse(await request.json())
    await requireBusinessPlan(ctx.organizationId)
    const { row, location } = await requireLocation(ctx.organizationId)
    const [business, profile] = await Promise.all([
      getLocation(row, location),
      prisma.businessProfile.findUnique({ where: { organizationId: ctx.organizationId } }),
    ])
    await countDraft(ctx.organizationId)
    return { text: await writeUpdate(profile, business.title, topic) }
  })
}
