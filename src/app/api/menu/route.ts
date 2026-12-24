import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { TOOL_IDS } from '@/lib/navigation'
import { plannerRoute } from '@/lib/planner/http'
import { PlannerError } from '@/lib/planner/service'

export const dynamic = 'force-dynamic'

const schema = z.union([
  z.object({ tool: z.enum(TOOL_IDS), on: z.boolean() }),
  z.object({ simpleMenu: z.boolean() }),
])

// PATCH /api/menu - Add or remove a tool, or switch between the short and the full menu
export async function PATCH(request: Request) {
  return plannerRoute(async ({ organizationId, role }) => {
    if (role !== 'OWNER' && role !== 'ADMIN') throw new PlannerError('Only owners and admins can change this', 403)
    const input = schema.parse(await request.json())
    if ('simpleMenu' in input) {
      const { simpleMenu } = input
      await prisma.plannerAccount.upsert({
        where: { organizationId },
        create: { organizationId, simpleMenu },
        update: { simpleMenu },
      })
      return
    }
    await prisma.$transaction(async (tx) => {
      // Locked, so two quick clicks do not undo each other
      await tx.$queryRaw`SELECT "organizationId" FROM "PlannerAccount" WHERE "organizationId" = ${organizationId} FOR UPDATE`
      const account = await tx.plannerAccount.findUnique({ where: { organizationId }, select: { tools: true } })
      const others = (account?.tools ?? []).filter((t) => t !== input.tool)
      const tools = input.on ? [...others, input.tool] : others
      await tx.plannerAccount.upsert({ where: { organizationId }, create: { organizationId, tools }, update: { tools } })
    })
  })
}
