import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { handleAuthError } from '@/lib/auth-helpers'
import { canCompose, forbidden, getSocialContext } from '@/lib/social/auth'
import { maxAgeDaysSchema } from '@/lib/intelligence/feeds'

export const dynamic = 'force-dynamic'

const patchSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  category: z.string().trim().min(1).max(60).optional(),
  topics: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  active: z.boolean().optional(),
  maxAgeDays: maxAgeDaysSchema.optional(),
})

// PATCH /api/intelligence/sources/[id]
export async function PATCH(request: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  try {
    const ctx = await getSocialContext('earlier')
    if (!canCompose(ctx)) return forbidden()
    const data = patchSchema.parse(await request.json())

    const result = await prisma.contentSource.updateMany({
      where: { id: params.id, organizationId: ctx.organizationId },
      data,
    })
    if (result.count === 0) return NextResponse.json({ error: 'Source not found' }, { status: 404 })
    return NextResponse.json({ data: { id: params.id } })
  } catch (error) {
    try { return handleAuthError(error) } catch {}
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message || 'Validation error' }, { status: 400 })
    }
    console.error('Error updating content source:', error)
    return NextResponse.json({ error: 'Failed to update source' }, { status: 500 })
  }
}

// DELETE /api/intelligence/sources/[id]
export async function DELETE(_request: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  try {
    const ctx = await getSocialContext('earlier')
    if (!canCompose(ctx)) return forbidden()
    const result = await prisma.contentSource.deleteMany({
      where: { id: params.id, organizationId: ctx.organizationId },
    })
    if (result.count === 0) return NextResponse.json({ error: 'Source not found' }, { status: 404 })
    return NextResponse.json({ data: { id: params.id } })
  } catch (error) {
    try { return handleAuthError(error) } catch {}
    console.error('Error deleting content source:', error)
    return NextResponse.json({ error: 'Failed to delete source' }, { status: 500 })
  }
}
