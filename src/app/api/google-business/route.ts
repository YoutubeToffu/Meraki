import { prisma } from '@/lib/prisma'
import { isCheckoutOpen } from '@/lib/billing'
import { canCompose, canManageAccounts } from '@/lib/social/auth'
import { searchRoute } from '@/lib/planner/http'
import { ownsProduct } from '@/lib/access'
import { PlannerError } from '@/lib/planner/service'
import { getLocation, type BusinessStatus, type Location } from '@/lib/google-business/api'
import { disconnect, isBusinessAvailable } from '@/lib/google-business/connection'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// GET /api/google-business - Whether a profile is connected, and which business it is
export async function GET() {
  return searchRoute(async (ctx) => {
    const where = { organizationId: ctx.organizationId }
    const [saved, paid] = await Promise.all([prisma.googleBusinessConnection.findUnique({ where }), ownsProduct(ctx.organizationId, 'search')])
    let row = saved
    let location: Location | null = null
    let problem: string | null = null
    if (row && !row.expired && row.location) {
      try {
        location = await getLocation(row, row.location)
      } catch (error) {
        // The page must still open, so the person can choose another business or disconnect
        if (!(error instanceof PlannerError)) throw error
        problem = error.message
        row = await prisma.googleBusinessConnection.findUnique({ where }) // Google may just have ended the connection
      }
    }
    return {
      available: isBusinessAvailable(),
      paid,
      checkoutOpen: isCheckoutOpen('search'),
      canManage: canManageAccounts(ctx),
      canWrite: canCompose(ctx),
      connected: !!row && !row.expired,
      expired: !!row?.expired,
      email: row?.email ?? null,
      location,
      problem: row?.expired ? null : problem,
    } satisfies BusinessStatus
  })
}

// DELETE /api/google-business - Disconnect and delete our access
export async function DELETE() {
  return searchRoute(async (ctx) => {
    if (!canManageAccounts(ctx)) throw new PlannerError('Only owners and admins can disconnect this', 403)
    await disconnect(ctx.organizationId)
  })
}
