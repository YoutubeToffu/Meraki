import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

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

export async function getRequiredSession() {
  const session = await getSession()
  if (!session?.user) {
    throw new AuthError('Unauthorized')
  }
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
  throw error
}
