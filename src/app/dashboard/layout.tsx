import type { Workspace } from '@/components/layout/access'
import { DashboardShell } from '@/components/layout/dashboard-shell'
import { accessOf, accessSelect } from '@/lib/access'
import { getSession } from '@/lib/auth-helpers'
import { isCheckoutOpen } from '@/lib/billing'
import { shortMenu } from '@/lib/navigation'
import { PRODUCT_IDS } from '@/lib/products'
import { prisma } from '@/lib/prisma'

const FULL: Workspace = { earlier: true, owned: [], onSale: [], menu: null, checkout: [] }

// What this workspace may open, and what its menu shows.
async function workspace(): Promise<Workspace> {
  const session = await getSession()
  const organizationId = (session?.user as { organizationId?: string } | undefined)?.organizationId
  if (!organizationId) return FULL
  try {
    const row = await prisma.organization.findUniqueOrThrow({ where: { id: organizationId }, select: accessSelect })
    const access = accessOf(row)
    return {
      ...access,
      menu: row.plannerAccount?.simpleMenu ? shortMenu(access, row.plannerAccount.tools) : null,
      checkout: PRODUCT_IDS.filter(isCheckoutOpen),
    }
  } catch (err) {
    // The full menu is better than no app. The APIs behind it check for themselves.
    console.error('Could not read what this workspace may open:', err)
    return FULL
  }
}

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <DashboardShell workspace={await workspace()}>{children}</DashboardShell>
}
