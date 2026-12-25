import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { canManageAccounts } from '@/lib/social/auth'
import { plannerRoute } from '@/lib/planner/http'
import { PlannerError } from '@/lib/planner/service'
import { listLocations } from '@/lib/google-business/api'
import { requireConnection } from '@/lib/google-business/connection'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// GET /api/google-business/location - The businesses this Google account manages
export async function GET() {
  return plannerRoute(async (ctx) => listLocations(await requireConnection(ctx.organizationId)))
}

// PUT /api/google-business/location - Choose one of them
export async function PUT(request: Request) {
  return plannerRoute(async (ctx) => {
    if (!canManageAccounts(ctx)) throw new PlannerError('Only owners and admins can change this', 403)
    const { id } = z.object({ id: z.string() }).parse(await request.json())
    const locations = await listLocations(await requireConnection(ctx.organizationId))
    if (!locations.some((l) => l.id === id)) throw new PlannerError('That business was not found', 404)
    await prisma.googleBusinessConnection.update({ where: { organizationId: ctx.organizationId }, data: { location: id } })
  })
}
