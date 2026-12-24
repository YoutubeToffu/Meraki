import { DashboardShell } from '@/components/layout/dashboard-shell'
import { getSession } from '@/lib/auth-helpers'
import { prisma } from '@/lib/prisma'

// The added tools for workspaces on the short menu, or null for the full menu.
async function simpleMenuTools(): Promise<string[] | null> {
  const session = await getSession()
  const organizationId = (session?.user as { organizationId?: string } | undefined)?.organizationId
  if (!organizationId) return null
  try {
    const account = await prisma.plannerAccount.findUnique({ where: { organizationId }, select: { simpleMenu: true, tools: true } })
    return account?.simpleMenu ? account.tools : null
  } catch (err) {
    // The full menu is better than no app
    console.error('Could not read the menu choice:', err)
    return null
  }
}

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <DashboardShell simpleTools={await simpleMenuTools()}>{children}</DashboardShell>
}
