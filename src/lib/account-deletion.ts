import { prisma } from '@/lib/prisma'
import { closeBilling } from '@/lib/billing'
import { disconnectGmail } from '@/lib/gmail'
import { disconnect as disconnectGoogleBusiness } from '@/lib/google-business/connection'

const SLOW_DELETE = { timeout: 60_000, maxWait: 10_000 }

// Deletes a business and everything in it: people, leads, emails, posts, plans, files and connections.
export async function deleteOrganization(organizationId: string) {
  // Billing first: if it cannot be stopped, keep the account so nobody pays for something they cannot open
  await closeBilling(organizationId)
  await disconnectGmail(organizationId).catch((error) => console.error('Could not disconnect Gmail:', error))
  await disconnectGoogleBusiness(organizationId).catch((error) => console.error('Could not disconnect Google Business:', error))

  await prisma.$transaction(async (tx) => {
    const users = await tx.user.findMany({ where: { organizationId }, select: { email: true } })
    // These point at people, so they have to go before the people do
    await tx.meeting.deleteMany({ where: { lead: { organizationId } } })
    await tx.socialPost.deleteMany({ where: { organizationId } })
    // These are not linked to the organization in the database, so deleting it would leave them behind
    await tx.leadForm.deleteMany({ where: { organizationId } })
    await tx.aiSuggestion.deleteMany({ where: { organizationId } })
    await tx.task.deleteMany({ where: { organizationId } })
    await tx.passwordResetToken.deleteMany({ where: { email: { in: users.map((u) => u.email) } } })
    // Everything else is deleted along with these
    await tx.lead.deleteMany({ where: { organizationId } })
    await tx.organization.delete({ where: { id: organizationId } })
  }, SLOW_DELETE)
}

// Removes one person and keeps the business. Their meetings and posts move to the owner.
export async function deleteMember(userId: string, organizationId: string) {
  await prisma.$transaction(async (tx) => {
    const user = await tx.user.findFirstOrThrow({ where: { id: userId, organizationId } })
    const owner = await tx.user.findFirstOrThrow({ where: { organizationId, role: 'OWNER', id: { not: userId } } })
    await tx.meeting.updateMany({ where: { hostId: userId }, data: { hostId: owner.id } })
    await tx.socialPost.updateMany({ where: { createdById: userId }, data: { createdById: owner.id } })
    await tx.task.updateMany({ where: { assigneeId: userId }, data: { assigneeId: null } })
    await tx.passwordResetToken.deleteMany({ where: { email: user.email } })
    await tx.user.delete({ where: { id: userId } })
  }, SLOW_DELETE)
}
