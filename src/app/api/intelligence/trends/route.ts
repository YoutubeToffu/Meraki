import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { handleAuthError } from '@/lib/auth-helpers'
import { getSocialContext } from '@/lib/social/auth'
import { recentTrendsWhere } from '@/lib/intelligence/service'

export const dynamic = 'force-dynamic'

// GET /api/intelligence/trends?category= - Recent items from monitored feeds
export async function GET(request: Request) {
  try {
    const ctx = await getSocialContext('earlier')
    const category = new URL(request.url).searchParams.get('category')
    const items = await prisma.trendItem.findMany({
      where: await recentTrendsWhere(ctx.organizationId, category || undefined),
      include: { source: { select: { name: true, category: true } }, _count: { select: { ideas: true } } },
      orderBy: [{ publishedAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }],
      take: 100,
    })
    return NextResponse.json({ data: items })
  } catch (error) {
    try { return handleAuthError(error) } catch {}
    console.error('Error listing trend items:', error)
    return NextResponse.json({ error: 'Failed to fetch trends' }, { status: 500 })
  }
}
