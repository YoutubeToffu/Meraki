const { test } = require('node:test')
const assert = require('node:assert/strict')
const { isRecentArticle, recentSourceConditions, googleNewsUrl, feedFetchUrl, maxAgeDaysSchema } = require('./feeds.ts')

test('age limit includes the exact cutoff and excludes older, future and undated articles', () => {
  const now = new Date('2026-11-16T12:00:00Z')
  assert.equal(isRecentArticle(new Date('2026-11-13T12:00:00Z'), 3, now), true)
  assert.equal(isRecentArticle(new Date('2026-11-13T11:59:59.999Z'), 3, now), false)
  assert.equal(isRecentArticle(new Date('2026-11-16T12:00:00.001Z'), 3, now), false)
  assert.equal(isRecentArticle(null, 3, now), false)
  assert.equal(isRecentArticle(new Date('2026-11-12T12:00:00Z'), 7, now), true)
})

test('query conditions enforce each source age window, including stored items', () => {
  const now = new Date('2026-11-16T12:00:00Z')
  const conditions = recentSourceConditions([
    { id: 'a', maxAgeDays: 3 }, { id: 'b', maxAgeDays: 7 }, { id: 'c', maxAgeDays: 3 },
  ], now)
  assert.deepEqual(conditions, [
    { sourceId: { in: ['a', 'c'] }, publishedAt: { gte: new Date('2026-11-13T12:00:00Z'), lte: now } },
    { sourceId: { in: ['b'] }, publishedAt: { gte: new Date('2026-11-09T12:00:00Z'), lte: now } },
  ])
  assert.deepEqual(recentSourceConditions([], now), [])
})

test('Google News uses US English, topic OR matching and category fallback', () => {
  const url = new URL(googleNewsUrl(['AI recruiting', 'talent acquisition'], 'HR'))
  assert.equal(url.searchParams.get('q'), '"AI recruiting" OR "talent acquisition"')
  assert.equal(url.searchParams.get('hl'), 'en-US')
  assert.equal(url.searchParams.get('gl'), 'US')
  assert.equal(url.searchParams.get('ceid'), 'US:en')
  assert.equal(new URL(googleNewsUrl([], 'HR & hiring')).searchParams.get('q'), '"HR & hiring"')
})

test('Google News replaces stale age filters without altering other RSS URLs', () => {
  const url = new URL(feedFetchUrl('https://news.google.com/rss/search?q=AI%20OR%20recruitment%20when%3A3d&hl=en-US', 7))
  assert.equal(url.searchParams.get('q'), '(AI OR recruitment) when:7d')
  assert.equal(url.searchParams.get('hl'), 'en-US')
  const rss = 'https://www.hrdive.com/feeds/news/'
  assert.equal(feedFetchUrl(rss, 7), rss)
})

test('age settings reject empty, fractional and out-of-range values', () => {
  for (const value of [0, -1, 366, 1.5, '3', null]) {
    assert.equal(maxAgeDaysSchema.safeParse(value).success, false)
  }
})
