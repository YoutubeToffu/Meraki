import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { claimTrial, currentTrial, forgetTrial, sourceOf } from '@/lib/planner/trial'
import { countPromotion } from '@/lib/promotions'
import { generateSlug } from '@/lib/utils'

export async function freeSlug(name: string): Promise<string> {
  const base = generateSlug(name) || 'workspace'
  let slug = base
  for (let n = 1; await prisma.organization.findUnique({ where: { slug }, select: { id: true } }); n++) slug = `${base}-${n}`
  return slug
}

// Emails were saved as people typed them, so capital letters must not make a second account.
export const findUserByEmail = (email: string) =>
  prisma.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } }, include: { organization: true } })

// An account for someone who comes only for social media. Saves the free plan they just made, if there is one.
export async function createPlannerAccount(user: { email: string; name: string | null; password: string | null }) {
  const trial = await currentTrial()
  const ready = trial?.status === 'READY' ? trial : null
  const businessName = (ready?.details as { name?: string } | null)?.name || user.name || user.email.split('@')[0]
  const slug = await freeSlug(businessName)
  const created = await prisma.$transaction(
    async (tx) => {
      const organization = await tx.organization.create({
        data: {
          name: businessName,
          slug,
          users: { create: { ...user, name: user.name || businessName, role: 'OWNER' } },
          plannerAccount: { create: { simpleMenu: true } },
        } satisfies Prisma.OrganizationCreateInput,
        include: { users: true },
      })
      if (ready) await claimTrial(tx, ready, { organizationId: organization.id, userId: organization.users[0].id })
      return organization
    },
    { timeout: 30_000, maxWait: 10_000 },
  )
  if (ready) await forgetTrial()
  await countPromotion('signup', (trial && sourceOf(trial)) || 'direct')
  return created
}
