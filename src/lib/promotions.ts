import { prisma } from '@/lib/prisma'

// Counts how many people came from each promotion and what they did. Only daily totals are kept, nothing about a person.

export type PromotionEvent = 'visit' | 'plan' | 'signup'
export const REPORT_DAYS = 30
const SOURCES_PER_DAY = 100 // anyone can type a source into a link, so the rest are counted together

export const cleanSource = (value: unknown): string =>
  (typeof value === 'string' ? value : '').trim().toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'direct'

export async function countPromotion(event: PromotionEvent, source: string): Promise<void> {
  const day = new Date(new Date().toISOString().slice(0, 10))
  const count = (name: string) =>
    prisma.promotionCount.upsert({
      where: { day_source_event: { day, source: name, event } },
      create: { day, source: name, event, count: 1 },
      update: { count: { increment: 1 } },
    })
  try {
    const { count: known } = await prisma.promotionCount.updateMany({ where: { day, source, event }, data: { count: { increment: 1 } } })
    if (known) return
    await count((await prisma.promotionCount.count({ where: { day, event } })) < SOURCES_PER_DAY ? source : 'other')
  } catch (err) {
    // Counting must never stop someone from using the page
    console.error('Could not count a promotion:', err)
  }
}

export type PromotionRow = { source: string } & Record<PromotionEvent, number>

export async function promotionReport(): Promise<PromotionRow[]> {
  const since = new Date(new Date().toISOString().slice(0, 10))
  since.setUTCDate(since.getUTCDate() - REPORT_DAYS + 1)
  const totals = await prisma.promotionCount.groupBy({ by: ['source', 'event'], where: { day: { gte: since } }, _sum: { count: true } })
  const rows = new Map<string, PromotionRow>()
  for (const { source, event, _sum } of totals) {
    const row = rows.get(source) ?? { source, visit: 0, plan: 0, signup: 0 }
    row[event as PromotionEvent] = _sum.count ?? 0
    rows.set(source, row)
  }
  return Array.from(rows.values()).sort((a, b) => b.signup - a.signup || b.plan - a.plan || b.visit - a.visit)
}
