import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { handleAuthError } from '@/lib/auth-helpers'
import { canCompose, forbidden, getSocialContext } from '@/lib/social/auth'
import { assertPublicUrl } from '@/lib/intelligence/rss'
import { refreshSources } from '@/lib/intelligence/service'
import { googleNewsUrl, isGoogleNewsFeed, maxAgeDaysSchema } from '@/lib/intelligence/feeds'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

const sourceSchema = z.object({
  name: z.string().trim().min(1).max(100),
  url: z.string().trim().url().max(1000),
  category: z.string().trim().min(1).max(60),
  topics: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  active: z.boolean().optional(),
  maxAgeDays: maxAgeDaysSchema.default(3),
  addGoogleNews: z.boolean().default(true),
})

// GET /api/intelligence/sources - List feed sources
export async function GET() {
  try {
    const ctx = await getSocialContext('earlier')
    const sources = await prisma.contentSource.findMany({
      where: { organizationId: ctx.organizationId },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
      include: { _count: { select: { items: true } } },
    })
    return NextResponse.json({ data: sources })
  } catch (error) {
    try { return handleAuthError(error) } catch {}
    console.error('Error listing content sources:', error)
    return NextResponse.json({ error: 'Failed to fetch sources' }, { status: 500 })
  }
}

// POST /api/intelligence/sources - Add a feed source and fetch it once
export async function POST(request: Request) {
  try {
    const ctx = await getSocialContext('earlier')
    if (!canCompose(ctx)) return forbidden()

    const { addGoogleNews, ...data } = sourceSchema.parse(await request.json())
    try {
      await assertPublicUrl(data.url)
    } catch (e) {
      return NextResponse.json({ error: e instanceof Error ? e.message : 'Invalid feed URL' }, { status: 400 })
    }

    const exists = await prisma.contentSource.findUnique({
      where: { organizationId_url: { organizationId: ctx.organizationId, url: data.url } },
      select: { id: true },
    })
    if (exists) return NextResponse.json({ error: 'This feed is already added' }, { status: 409 })

    const { source, companion } = await prisma.$transaction(async (tx) => {
      const source = await tx.contentSource.create({
        data: { ...data, active: data.active ?? true, organizationId: ctx.organizationId },
      })
      const url = googleNewsUrl(data.topics, data.category)
      const companion = addGoogleNews && !isGoogleNewsFeed(data.url)
        ? await tx.contentSource.upsert({
            where: { organizationId_url: { organizationId: ctx.organizationId, url } },
            update: {},
            create: {
              name: `Google News: ${data.category}`.slice(0, 100),
              url,
              category: data.category,
              topics: data.topics,
              maxAgeDays: data.maxAgeDays,
              active: data.active ?? true,
              organizationId: ctx.organizationId,
            },
          })
        : null
      return { source, companion }
    })
    await refreshSources({ organizationId: ctx.organizationId, sourceId: source.id })
    if (companion) await refreshSources({ organizationId: ctx.organizationId, sourceId: companion.id })
    const fresh = await prisma.contentSource.findUnique({ where: { id: source.id } })
    const googleNews = companion
      ? await prisma.contentSource.findUnique({ where: { id: companion.id } })
      : null
    return NextResponse.json({ data: fresh, googleNews }, { status: 201 })
  } catch (error) {
    try { return handleAuthError(error) } catch {}
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message || 'Validation error' }, { status: 400 })
    }
    console.error('Error creating content source:', error)
    return NextResponse.json({ error: 'Failed to add source' }, { status: 500 })
  }
}
