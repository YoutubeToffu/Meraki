import { openPortal } from '@/lib/billing'
import { plannerRoute } from '@/lib/planner/http'
import { PlannerError } from '@/lib/planner/service'

export const dynamic = 'force-dynamic'

// POST /api/billing/portal - Open Stripe's page for the card, invoices and cancelling
export async function POST() {
  return plannerRoute(async ({ organizationId, role }) => {
    if (role !== 'OWNER' && role !== 'ADMIN') throw new PlannerError('Only owners and admins can manage billing', 403)
    return { url: await openPortal(organizationId) }
  })
}
