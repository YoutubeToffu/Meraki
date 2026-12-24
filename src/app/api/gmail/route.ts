import { NextResponse } from 'next/server'
import { getRequiredSession, handleAuthError } from '@/lib/auth-helpers'
import { disconnectGmail } from '@/lib/gmail'

export const dynamic = 'force-dynamic'

// DELETE /api/gmail: disconnect and remove GrowZen AI's access
export async function DELETE() {
  try {
    const session = await getRequiredSession()
    const user = session.user as { organizationId?: string; role?: string }
    if (!user.organizationId) return NextResponse.json({ error: 'Organization not found' }, { status: 400 })
    if (user.role !== 'OWNER' && user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    await disconnectGmail(user.organizationId)
    return NextResponse.json({ connected: false })
  } catch (error) {
    try { return handleAuthError(error) } catch {}
    console.error('Gmail disconnect error:', error)
    return NextResponse.json({ error: 'Failed to disconnect Gmail' }, { status: 500 })
  }
}
