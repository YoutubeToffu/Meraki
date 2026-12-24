import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { isCheckoutOpen, isRunning, refreshSubscription } from '@/lib/billing'
import { plannerRoute } from '@/lib/planner/http'
import { PlannerError } from '@/lib/planner/service'

export const dynamic = 'force-dynamic'

// GET /api/billing - The plan and subscription of this workspace
export async function GET() {
  return plannerRoute(async ({ organizationId, role }) => {
    await refreshSubscription(organizationId)
    const organization = await prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { plan: true, plannerAccount: true },
    })
    const account = organization.plannerAccount
    return {
      canManage: role === 'OWNER' || role === 'ADMIN',
      paid: organization.plan !== 'FREE',
      checkoutOpen: isCheckoutOpen(),
      simpleMenu: account?.simpleMenu ?? false,
      subscription: account?.subscriptionStatus
        ? {
            running: isRunning(account),
            pastDue: account.subscriptionStatus === 'past_due',
            endsAt: account.currentPeriodEnd,
            cancelled: account.cancelAtPeriodEnd,
          }
        : null,
    }
  })
}

// PATCH /api/billing - Show only the social media tools, or everything
export async function PATCH(request: Request) {
  return plannerRoute(async ({ organizationId, role }) => {
    if (role !== 'OWNER' && role !== 'ADMIN') throw new PlannerError('Only owners and admins can change this', 403)
    const { simpleMenu } = z.object({ simpleMenu: z.boolean() }).parse(await request.json())
    await prisma.plannerAccount.upsert({
      where: { organizationId },
      create: { organizationId, simpleMenu },
      update: { simpleMenu },
    })
  })
}
