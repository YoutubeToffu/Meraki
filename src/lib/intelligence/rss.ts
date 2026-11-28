import { lookup } from 'dns/promises'
import { isIP } from 'net'

export interface FeedItem {
  guid: string
  title: string
  link: string
  summary: string
  publishedAt: Date | null
}

const MAX_BYTES = 2 * 1024 * 1024
const MAX_ITEMS = 30
export const FEED_REFRESH_INTERVAL_MS = 15 * 60 * 1000

export function rateLimitRetryAt(retryAfter: string | null, now = new Date()): Date {
  const minimum = now.getTime() + FEED_REFRESH_INTERVAL_MS
  const value = retryAfter?.trim()
  const retryTime = value && /^\d+$/.test(value)
    ? now.getTime() + Number(value) * 1000
    : value ? Date.parse(value) : NaN
  return new Date(Number.isFinite(retryTime) ? Math.max(minimum, retryTime) : minimum)
}

export class FeedRateLimitError extends Error {
  retryAt: Date

  constructor(retryAfter: string | null) {
    const retryAt = rateLimitRetryAt(retryAfter)
    super(`Feed provider rate limited this request (HTTP 429). Try refreshing after ${retryAt.toISOString()}. Other RSS sources can still be used.`)
    this.retryAt = retryAt
  }
}

function isPrivateIp(ip: string): boolean {
  if (ip.includes(':')) {
    const v = ip.toLowerCase()
    return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80') || v.startsWith('::ffff:')
  }
  const [a, b] = ip.split('.').map(Number)
  return (
    a === 10 || a === 127 || a === 0 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127)
  )
}

// Feed URLs are user supplied and fetched server-side, so block internal addresses.
export async function assertPublicUrl(raw: string): Promise<URL> {
  const url = new URL(raw)
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('Feed URL must be http(s)')
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('Feed URL must be publicly reachable')
  }
  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true })
  if (addresses.some((a) => isPrivateIp(a.address))) throw new Error('Feed URL must be publicly reachable')
  return url
}

const decodeEntities = (s: string) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&amp;/g, '&')

const clean = (s: string) =>
  decodeEntities(
    s
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/\s+/g, ' ')
    .trim()

function tag(block: string, names: string[]): string {
  for (const name of names) {
    const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'))
    if (m) return m[1]
  }
  return ''
}

function linkOf(block: string): string {
  const atom = block.match(/<link\b[^>]*\bhref=["']([^"']+)["'][^>]*>/i)
  if (atom) return decodeEntities(atom[1]).trim()
  return clean(tag(block, ['link']))
}

export function parseFeed(xml: string): FeedItem[] {
  const blocks = xml.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) || []
  const items: FeedItem[] = []
  for (const block of blocks) {
    const title = clean(tag(block, ['title']))
    const link = linkOf(block)
    if (!title || !/^https?:\/\//i.test(link)) continue
    const guid = clean(tag(block, ['guid', 'id'])) || link
    const summary = clean(tag(block, ['description', 'summary', 'content:encoded', 'content'])).slice(0, 2000)
    const date = new Date(clean(tag(block, ['pubDate', 'published', 'updated', 'dc:date'])))
    items.push({ guid, title: title.slice(0, 500), link, summary, publishedAt: isNaN(date.getTime()) ? null : date })
  }
  return items.sort((a, b) => (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0)).slice(0, MAX_ITEMS)
}

export async function fetchFeed(rawUrl: string): Promise<FeedItem[]> {
  let url = await assertPublicUrl(rawUrl)
  let res: Response | undefined
  // Follow redirects manually so every hop is checked.
  for (let hop = 0; hop < 3; hop++) {
    res = await fetch(url, {
      redirect: 'manual',
      signal: AbortSignal.timeout(10000),
      headers: { 'User-Agent': 'MerakiTrendMonitor/1.0', Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' },
    })
    const location = res.headers.get('location')
    if (res.status >= 300 && res.status < 400 && location) {
      url = await assertPublicUrl(new URL(location, url).toString())
      continue
    }
    break
  }
  if (res?.status === 429) throw new FeedRateLimitError(res.headers.get('retry-after'))
  if (!res || !res.ok) throw new Error(`Feed returned HTTP ${res?.status ?? 'error'}`)

  const text = (await res.text()).slice(0, MAX_BYTES)
  const items = parseFeed(text)
  if (items.length === 0) throw new Error('No feed items found (is this an RSS/Atom URL?)')
  return items
}
