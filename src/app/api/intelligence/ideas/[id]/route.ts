import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { handleAuthError } from '@/lib/auth-helpers'
import { canCompose, forbidden, getSocialContext } from '@/lib/social/auth'

export const dynamic = 'force-dynamic'

// DELETE /api/intelligence/ideas/[id] - Dismiss an unused idea
export async function DELETE(_request: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  try {
    const ctx = await getSocialContext('earlier')
    if (!canCompose(ctx)) return forbidden()
    const result = await prisma.contentIdea.updateMany({
      where: { id: params.id, organizationId: ctx.organizationId, status: 'NEW' },
      data: { status: 'DISMISSED' },
    })
    if (result.count === 0) return NextResponse.json({ error: 'Idea not found or already used' }, { status: 404 })
    return NextResponse.json({ data: { id: params.id } })
  } catch (error) {
    try { return handleAuthError(error) } catch {}
    console.error('Error dismissing idea:', error)
    return NextResponse.json({ error: 'Failed to dismiss idea' }, { status: 500 })
  }
}
