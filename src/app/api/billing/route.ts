import { prisma } from '@/lib/prisma'
import { accessOf, accessSelect } from '@/lib/access'
import { refreshSubscriptions } from '@/lib/billing'
import { plannerRoute } from '@/lib/planner/http'

export const dynamic = 'force-dynamic'

// GET /api/billing - What this workspace pays for
export async function GET() {
  return plannerRoute(async ({ organizationId, role }) => {
    const subscriptions = await refreshSubscriptions(organizationId)
    const organization = await prisma.organization.findUniqueOrThrow({ where: { id: organizationId }, select: accessSelect })
    const { earlier, owned } = accessOf(organization)
    return {
      canManage: role === 'OWNER' || role === 'ADMIN',
      owned,
      subscriptions,
      simpleMenu: organization.plannerAccount?.simpleMenu ?? false,
      hadFullMenu: earlier,
    }
  })
}
