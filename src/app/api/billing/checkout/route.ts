import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { finishCheckout, startCheckout } from '@/lib/billing'
import { plannerRoute } from '@/lib/planner/http'
import { PlannerError } from '@/lib/planner/service'
import { PRODUCT_IDS } from '@/lib/products'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// POST /api/billing/checkout - Open Stripe's payment page
export async function POST(request: Request) {
  return plannerRoute(async ({ organizationId, userId, role }) => {
    const { product } = z.object({ product: z.enum(PRODUCT_IDS) }).parse(await request.json())
    if (role !== 'OWNER' && role !== 'ADMIN') throw new PlannerError('Only owners and admins can buy this', 403)
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true } })
    return { url: await startCheckout(organizationId, user.email, product) }
  })
}

// PUT /api/billing/checkout - Switch the product on as soon as the customer comes back from paying
export async function PUT(request: Request) {
  return plannerRoute(async ({ organizationId }) => {
    const { session } = z.object({ session: z.string().startsWith('cs_').max(200) }).parse(await request.json())
    return { product: await finishCheckout(organizationId, session) }
  })
}
