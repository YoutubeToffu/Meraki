import { NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { getRequiredSession, handleAuthError } from '@/lib/auth-helpers'
import { deleteMember, deleteOrganization } from '@/lib/account-deletion'
import { BillingNotClosedError } from '@/lib/billing'

export const dynamic = 'force-dynamic'
export const maxDuration = 90

const schema = z.object({ email: z.string().trim(), password: z.string().optional() })

const fail = (error: string, status: number) => NextResponse.json({ error }, { status })

// GET /api/settings/account - What the delete form needs to ask for
export async function GET() {
  try {
    const session = await getRequiredSession()
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: (session.user as any).id },
      select: { email: true, password: true, role: true },
    })
    return NextResponse.json({ data: { email: user.email, hasPassword: !!user.password, deletesBusiness: user.role === 'OWNER' } })
  } catch (error) {
    try { return handleAuthError(error) } catch {}
    console.error('Error loading account:', error)
    return fail('Failed to load your account', 500)
  }
}

// DELETE /api/settings/account - The owner deletes the whole business; anyone else deletes only themselves
export async function DELETE(request: Request) {
  try {
    const session = await getRequiredSession()
    const input = schema.parse(await request.json())
    const user = await prisma.user.findUniqueOrThrow({ where: { id: (session.user as any).id } })
    if (input.email.toLowerCase() !== user.email.toLowerCase()) return fail('Type your own email address to confirm.', 400)
    if (user.password && !(await bcrypt.compare(input.password || '', user.password))) {
      return fail('That password is not right.', 400)
    }
    if (user.role === 'OWNER') await deleteOrganization(user.organizationId)
    else await deleteMember(user.id, user.organizationId)
    return NextResponse.json({ message: 'Your account was deleted' })
  } catch (error) {
    try { return handleAuthError(error) } catch {}
    if (error instanceof z.ZodError) return fail('Type your email address to confirm.', 400)
    if (error instanceof BillingNotClosedError) {
      return fail('We could not cancel your subscription, so nothing was deleted. Try again, or write to connect@growzenai.com.', 502)
    }
    console.error('Error deleting account:', error)
    return fail('We could not delete your account. Please try again.', 500)
  }
}
