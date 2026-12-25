import { NextResponse } from 'next/server'
import { z } from 'zod'
import { handleAuthError } from '@/lib/auth-helpers'
import { canCompose, forbidden, getSocialContext } from '@/lib/social/auth'
import { AiNotConfiguredError, TONES } from '@/lib/social/ai'
import { IdeaError, draftFromIdea } from '@/lib/intelligence/service'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

const schema = z.object({ tone: z.enum(TONES).default('professional') })

// POST /api/intelligence/ideas/[id]/draft - Create a DRAFT social post (goes through normal approval)
export async function POST(request: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  try {
    const ctx = await getSocialContext('earlier')
    if (!canCompose(ctx)) return forbidden()
    const { tone } = schema.parse(await request.json().catch(() => ({})))
    const result = await draftFromIdea({
      ideaId: params.id,
      organizationId: ctx.organizationId,
      userId: ctx.userId,
      tone,
    })
    return NextResponse.json({ data: result }, { status: 201 })
  } catch (error) {
    if (error instanceof IdeaError) return NextResponse.json({ error: error.message }, { status: error.status })
    if (error instanceof AiNotConfiguredError) {
      return NextResponse.json({ error: error.message }, { status: 503 })
    }
    try { return handleAuthError(error) } catch {}
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message || 'Validation error' }, { status: 400 })
    }
    console.error('Error drafting from idea:', error)
    return NextResponse.json({ error: 'Failed to create draft' }, { status: 500 })
  }
}
