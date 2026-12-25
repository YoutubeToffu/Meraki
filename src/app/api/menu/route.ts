import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { getAccess } from '@/lib/access'
import { TOOLS } from '@/lib/navigation'
import { plannerRoute } from '@/lib/planner/http'
import { PlannerError } from '@/lib/planner/service'

export const dynamic = 'force-dynamic'

const schema = z.union([
  z.object({ product: z.enum(['search', 'crm']), on: z.boolean() }),
  z.object({ simpleMenu: z.boolean() }),
])

// PATCH /api/menu - For accounts made before products were sold one by one: switch between the short
// and the full menu, or choose which of their pages the short menu shows. Everyone else sees what they bought.
export async function PATCH(request: Request) {
  return plannerRoute(async ({ organizationId, role }) => {
    if (role !== 'OWNER' && role !== 'ADMIN') throw new PlannerError('Only owners and admins can change this', 403)
    const input = schema.parse(await request.json())
    if (!(await getAccess(organizationId)).earlier) throw new PlannerError('Your menu shows what you have bought. See More tools.', 403)
    if ('simpleMenu' in input) {
      const { simpleMenu } = input
      await prisma.plannerAccount.upsert({
        where: { organizationId },
        create: { organizationId, simpleMenu },
        update: { simpleMenu },
      })
      return
    }
    const lines: string[] = TOOLS.filter((t) => t.product === input.product).map((t) => t.id)
    if (input.product === 'crm') lines.push('results')
    await prisma.$transaction(async (tx) => {
      // Locked, so two quick clicks do not undo each other
      await tx.$queryRaw`SELECT "organizationId" FROM "PlannerAccount" WHERE "organizationId" = ${organizationId} FOR UPDATE`
      const account = await tx.plannerAccount.findUnique({ where: { organizationId }, select: { tools: true } })
      const others = (account?.tools ?? []).filter((t) => !lines.includes(t))
      const tools = input.on ? [...others, ...lines] : others
      await tx.plannerAccount.upsert({ where: { organizationId }, create: { organizationId, tools }, update: { tools } })
    })
  })
}
