import { DashboardShell } from '@/components/layout/dashboard-shell'
import { getSession } from '@/lib/auth-helpers'
import { prisma } from '@/lib/prisma'

async function usesSimpleMenu(): Promise<boolean> {
  const session = await getSession()
  const organizationId = (session?.user as { organizationId?: string } | undefined)?.organizationId
  if (!organizationId) return false
  try {
    const account = await prisma.plannerAccount.findUnique({ where: { organizationId }, select: { simpleMenu: true } })
    return account?.simpleMenu ?? false
  } catch (err) {
    // The full menu is better than no app
    console.error('Could not read the menu choice:', err)
    return false
  }
}

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <DashboardShell simple={await usesSimpleMenu()}>{children}</DashboardShell>
}
