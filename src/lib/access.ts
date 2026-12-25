import type { Organization, PlannerAccount, Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { canOpen, isProductId, PRODUCT_IDS, type Access, type Area, type ProductId } from '@/lib/products'

// Products have been sold one by one since this moment. Accounts made before it keep everything they had.
const SOLD_SEPARATELY_SINCE = new Date('2026-12-25T02:20:00Z')

// Stripe keeps retrying a failed card while past_due, so the product stays on until it gives up.
export const RUNNING = ['active', 'trialing', 'past_due']
export const isRunning = (account: Pick<PlannerAccount, 'subscriptionStatus'> | null) =>
  !!account?.subscriptionStatus && RUNNING.includes(account.subscriptionStatus)

type AccessRow = Pick<Organization, 'plan' | 'createdAt'> & {
  plannerAccount: Pick<PlannerAccount, 'createdAt' | 'tools' | 'subscriptionStatus' | 'simpleMenu'> | null
}
export const accessSelect = {
  plan: true,
  createdAt: true,
  plannerAccount: { select: { createdAt: true, tools: true, subscriptionStatus: true, simpleMenu: true } },
} satisfies Prisma.OrganizationSelect

// The planner is always on sale. PRODUCTS_ON_SALE="search,crm" opens the others.
export function productsOnSale(): ProductId[] {
  const others = (process.env.PRODUCTS_ON_SALE ?? '').split(',').map((id) => id.trim())
  return PRODUCT_IDS.filter((id) => id === 'social' || others.includes(id))
}

// A plan set by hand, or bought when there was only one, includes every product.
// ownsWhere below says the same for database searches.
function hasEverything({ plan, plannerAccount }: AccessRow): boolean {
  if (plan === 'FREE') return false
  return plan !== 'STARTER' || !plannerAccount || !isRunning(plannerAccount) || plannerAccount.createdAt < SOLD_SEPARATELY_SINCE
}

export function ownsWhere(product: 'search' | 'crm'): Prisma.OrganizationWhereInput {
  return {
    OR: [
      { plannerAccount: { tools: { has: product } } },
      { plan: { in: ['GROWTH', 'ENTERPRISE'] } },
      { plan: 'STARTER', plannerAccount: null },
      { plan: 'STARTER', plannerAccount: { OR: [{ subscriptionStatus: null }, { subscriptionStatus: { notIn: RUNNING } }, { createdAt: { lt: SOLD_SEPARATELY_SINCE } }] } },
    ],
  }
}

export function accessOf(row: AccessRow): Access {
  const account = row.plannerAccount
  return {
    // New accounts get their PlannerAccount row the moment they are made. The older sign-up did not make one.
    earlier: row.createdAt < SOLD_SEPARATELY_SINCE || !account || account.createdAt.getTime() - row.createdAt.getTime() > 60_000,
    // The planner's subscription sets Organization.plan. The other products are kept in PlannerAccount.tools.
    owned: hasEverything(row)
      ? [...PRODUCT_IDS]
      : [...(row.plan === 'FREE' ? [] : (['social'] as const)), ...(account?.tools ?? []).filter(isProductId)],
    onSale: productsOnSale(),
  }
}

export async function getAccess(organizationId: string): Promise<Access> {
  return accessOf(await prisma.organization.findUniqueOrThrow({ where: { id: organizationId }, select: accessSelect }))
}

export const ownsProduct = async (organizationId: string, product: ProductId) => (await getAccess(organizationId)).owned.includes(product)

export class LockedError extends Error {
  constructor() {
    super('This is part of a product you do not have yet. See More tools.')
    this.name = 'LockedError'
  }
}

export async function requireArea(organizationId: string, area: Area) {
  if (!canOpen(await getAccess(organizationId), area)) throw new LockedError()
}
