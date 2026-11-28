const { test } = require('node:test')
const assert = require('node:assert/strict')
const { fetchFeed, FeedRateLimitError, rateLimitRetryAt } = require('./rss.ts')

test('429 retry times honor Retry-After seconds and HTTP dates with a minimum cooldown', () => {
  const now = new Date('2026-11-16T12:00:00Z')
  assert.equal(rateLimitRetryAt('3600', now).toISOString(), '2026-11-16T13:00:00.000Z')
  assert.equal(rateLimitRetryAt('Mon, 16 Nov 2026 14:00:00 GMT', now).toISOString(), '2026-11-16T14:00:00.000Z')
  for (const header of [null, '', 'invalid', '30', '0', '-1', 'Mon, 16 Nov 2026 11:00:00 GMT']) {
    assert.equal(rateLimitRetryAt(header, now).toISOString(), '2026-11-16T12:15:00.000Z')
  }
})

test('feed HTTP 429 surfaces a retry time without immediate retrying', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response('', {
    status: 429, headers: { 'Retry-After': '3600' },
  }))
  const before = Date.now()
  await assert.rejects(fetchFeed('https://8.8.8.8/rss'), (error) => {
    assert.ok(error instanceof FeedRateLimitError)
    assert.match(error.message, /HTTP 429/)
    assert.ok(error.retryAt.getTime() >= before + 3600000)
    return true
  })
  assert.equal(fetch.mock.callCount(), 1)
})

test('other upstream failures remain errors rather than an empty success', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 503 }))
  await assert.rejects(fetchFeed('https://8.8.8.8/rss'), /HTTP 503/)
})
