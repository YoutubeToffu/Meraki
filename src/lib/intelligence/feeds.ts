import { z } from 'zod'

export const maxAgeDaysSchema = z.number().int().min(1).max(365)

const DAY_MS = 24 * 60 * 60 * 1000

export function publicationWindow(maxAgeDays: number, now = new Date()) {
  return { gte: new Date(now.getTime() - maxAgeDays * DAY_MS), lte: now }
}

export function isRecentArticle(publishedAt: Date | null, maxAgeDays: number, now = new Date()) {
  if (!publishedAt) return false
  const { gte, lte } = publicationWindow(maxAgeDays, now)
  return publishedAt >= gte && publishedAt <= lte
}

export function recentSourceConditions(sources: { id: string; maxAgeDays: number }[], now = new Date()) {
  const groups = new Map<number, string[]>()
  for (const source of sources) {
    const ids = groups.get(source.maxAgeDays) || []
    ids.push(source.id)
    groups.set(source.maxAgeDays, ids)
  }
  return Array.from(groups, ([days, ids]) => ({
    sourceId: { in: ids },
    publishedAt: publicationWindow(days, now),
  }))
}

export function isGoogleNewsFeed(raw: string) {
  const url = new URL(raw)
  return url.hostname === 'news.google.com' && url.pathname === '/rss/search'
}

export function googleNewsUrl(topics: string[], category: string) {
  const url = new URL('https://news.google.com/rss/search')
  const terms = topics.length ? topics : [category]
  url.searchParams.set('q', terms.map((term) => `"${term.replace(/"/g, '')}"`).join(' OR '))
  url.searchParams.set('hl', 'en-US')
  url.searchParams.set('gl', 'US')
  url.searchParams.set('ceid', 'US:en')
  return url.toString()
}

export function feedFetchUrl(raw: string, maxAgeDays: number) {
  if (!isGoogleNewsFeed(raw)) return raw
  const url = new URL(raw)
  const query = (url.searchParams.get('q') || '').replace(/\bwhen:\S+/gi, '').trim()
  url.searchParams.set('q', `(${query}) when:${maxAgeDays}d`)
  return url.toString()
}
