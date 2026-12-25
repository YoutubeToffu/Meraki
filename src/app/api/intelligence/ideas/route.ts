import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { handleAuthError } from '@/lib/auth-helpers'
import { canCompose, forbidden, getSocialContext } from '@/lib/social/auth'
import { AiNotConfiguredError } from '@/lib/social/ai'
import { generateIdeas } from '@/lib/intelligence/service'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

// GET /api/intelligence/ideas?status= - List content ideas
export async function GET(request: Request) {
  try {
    const ctx = await getSocialContext('earlier')
    const status = new URL(request.url).searchParams.get('status')
    const ideas = await prisma.contentIdea.findMany({
      where: {
        organizationId: ctx.organizationId,
        ...(status && ['NEW', 'DRAFTED', 'DISMISSED'].includes(status) ? { status: status as any } : {}),
      },
      include: { trendItem: { select: { title: true, link: true, source: { select: { name: true, category: true } } } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    })
    return NextResponse.json({ data: ideas })
  } catch (error) {
    try { return handleAuthError(error) } catch {}
    console.error('Error listing content ideas:', error)
    return NextResponse.json({ error: 'Failed to fetch ideas' }, { status: 500 })
  }
}

const generateSchema = z.object({ category: z.string().trim().max(60).optional() })

// POST /api/intelligence/ideas - Run the strategy engine over new trend items
export async function POST(request: Request) {
  try {
    const ctx = await getSocialContext('earlier')
    if (!canCompose(ctx)) return forbidden()
    const { category } = generateSchema.parse(await request.json().catch(() => ({})))
    const created = await generateIdeas(ctx.organizationId, { category: category || undefined })
    return NextResponse.json({ data: { created: created.length } })
  } catch (error) {
    if (error instanceof AiNotConfiguredError) {
      return NextResponse.json({ error: error.message }, { status: 503 })
    }
    try { return handleAuthError(error) } catch {}
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message || 'Validation error' }, { status: 400 })
    }
    console.error('Error generating content ideas:', error)
    return NextResponse.json({ error: 'Failed to generate ideas' }, { status: 500 })
  }
}
