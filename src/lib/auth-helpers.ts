import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { LockedError, requireArea } from '@/lib/access'
import type { Area } from '@/lib/products'

export async function getSession() {
  const session = await getServerSession(authOptions)
  const id = (session?.user as { id?: string } | undefined)?.id
  if (!session || !id) return null
  // A sign-in lasts 30 days, so check that the account has not been deleted or changed since
  const user = await prisma.user.findUnique({ where: { id }, select: { role: true, organizationId: true } })
  if (!user) return null
  Object.assign(session.user!, user)
  return session
}

// Pass the area an API belongs to, so only people who may open its pages can use it.
export async function getRequiredSession(area?: Area) {
  const session = await getSession()
  if (!session?.user) {
    throw new AuthError('Unauthorized')
  }
  if (area) await requireArea((session.user as { organizationId: string }).organizationId, area)
  return session
}

export class AuthError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AuthError'
  }
}

export function handleAuthError(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (error instanceof LockedError) {
    return NextResponse.json({ error: error.message }, { status: 402 })
  }
  throw error
}
