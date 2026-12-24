import { prisma } from '@/lib/prisma'
import { isCheckoutOpen, isRunning, refreshSubscription } from '@/lib/billing'
import { plannerRoute } from '@/lib/planner/http'

export const dynamic = 'force-dynamic'

// GET /api/billing - The plan and subscription of this workspace
export async function GET() {
  return plannerRoute(async ({ organizationId, role }) => {
    await refreshSubscription(organizationId)
    const organization = await prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { plan: true, createdAt: true, plannerAccount: true },
    })
    const account = organization.plannerAccount
    return {
      canManage: role === 'OWNER' || role === 'ADMIN',
      paid: organization.plan !== 'FREE',
      checkoutOpen: isCheckoutOpen(),
      simpleMenu: account?.simpleMenu ?? false,
      // New workspaces get this row the moment they are made, and add tools one at a time.
      // Only older ones used the full menu before, so only they can go back to it.
      hadFullMenu: !account || account.createdAt.getTime() - organization.createdAt.getTime() > 60_000,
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
