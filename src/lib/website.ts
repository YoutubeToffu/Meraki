import { lookup } from 'dns/promises'
import { isIP } from 'net'

// Reads a customer's public website. Every address, including each redirect,
// is checked first so nobody can use this to reach our own internal servers.

export class WebsiteError extends Error {}

const USER_AGENT = 'GrowZenAI/1.0 (reads a business website for its owner)'
const MAX_REDIRECTS = 5
const MAX_PAGE_BYTES = 3 * 1024 * 1024

function isPrivateIp(ip: string): boolean {
  const mapped = ip.toLowerCase().match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)
  if (mapped) return isPrivateIp(mapped[1])
  if (isIP(ip) === 6) {
    const v6 = ip.toLowerCase()
    return v6 === '::' || v6 === '::1' || /^(f[cd]|fe[89ab]|ff|::ffff:|64:ff9b:)/.test(v6)
  }
  const [a, b] = ip.split('.').map(Number)
  return (
    a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 168 || b === 0)) ||
    (a === 198 && (b === 18 || b === 19))
  )
}

async function assertPublic(url: URL) {
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new WebsiteError('That is not a website address.')
  if (url.port && !['80', '443'].includes(url.port)) throw new WebsiteError('That website address is not allowed.')
  const host = url.hostname.replace(/^\[|\]$/g, '')
  let addresses: string[]
  try {
    addresses = isIP(host) ? [host] : (await lookup(host, { all: true })).map((a) => a.address)
  } catch {
    throw new WebsiteError('We could not find that website. Check the spelling, or fill in the details yourself.')
  }
  if (addresses.length === 0 || addresses.some(isPrivateIp)) {
    throw new WebsiteError('That website address is not allowed.')
  }
}

async function readLimited(res: Response, maxBytes: number): Promise<Buffer> {
  if (!res.body) return Buffer.alloc(0)
  const chunks: Buffer[] = []
  let size = 0
  const reader = res.body.getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > maxBytes) {
      await reader.cancel()
      break
    }
    chunks.push(Buffer.from(value))
  }
  return Buffer.concat(chunks)
}

export async function fetchPublic(rawUrl: string, opts: { accept: string; maxBytes: number; timeoutMs?: number }) {
  let url = new URL(rawUrl)
  const signal = AbortSignal.timeout(opts.timeoutMs ?? 10_000)
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublic(url)
    const res = await fetch(url, {
      signal,
      redirect: 'manual',
      cache: 'no-store',
      headers: { 'User-Agent': USER_AGENT, Accept: opts.accept },
    })
    const location = res.headers.get('location')
    if (res.status >= 300 && res.status < 400 && location) {
      url = new URL(location, url)
      continue
    }
    return {
      ok: res.ok,
      status: res.status,
      headers: res.headers,
      url: url.toString(),
      contentType: res.headers.get('content-type') || '',
      body: await readLimited(res, opts.maxBytes),
    }
  }
  throw new WebsiteError('That website redirects too many times.')
}

// Sends something to a customer's site. Redirects are not followed, because the request can carry their password.
export async function sendPublic(rawUrl: string, init: RequestInit, timeoutMs = 30_000) {
  const url = new URL(rawUrl)
  await assertPublic(url)
  const res = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(timeoutMs),
    redirect: 'manual',
    cache: 'no-store',
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json', ...(init.headers as Record<string, string> | undefined) },
  })
  return { ok: res.ok, status: res.status, body: await readLimited(res, MAX_PAGE_BYTES) }
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", apos: "'", nbsp: ' ' }
const decode = (s: string) => s.replace(/&(#39|[a-z]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m)

export function htmlToText(html: string): string {
  return decode(
    html
      .replace(/<(script|style|noscript|iframe|svg|canvas)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/\s{2,}/g, ' ')
    .trim()
}

export function attr(tag: string, name: string): string | null {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'))
  return m ? decode(m[1] ?? m[2] ?? m[3] ?? '') : null
}

// Best guess at the logo: an image called "logo", then the phone home-screen icon.
export function findLogoUrls(html: string, baseUrl: string): string[] {
  const images = (html.match(/<img\b[^>]*>/gi) || []).filter((t) => /logo/i.test(t)).map((t) => attr(t, 'src'))
  const icons = (html.match(/<link\b[^>]*>/gi) || [])
    .filter((t) => /apple-touch-icon/i.test(attr(t, 'rel') || ''))
    .map((t) => attr(t, 'href'))
  return [...images, ...icons]
    .filter((u): u is string => !!u && !u.startsWith('data:'))
    .flatMap((u) => {
      try { return [new URL(u, baseUrl).toString()] } catch { return [] }
    })
    .slice(0, 3)
}

const HEX = /#([0-9a-f]{6}|[0-9a-f]{3})\b/gi

export function normaliseHex(hex: string): string {
  const h = hex.replace('#', '').toLowerCase()
  return `#${h.length === 3 ? h.split('').map((c) => c + c).join('') : h}`
}

function isColourful(hex: string): boolean {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const max = Math.max(r, g, b)
  return max - Math.min(r, g, b) > 50 && max > 60
}

// Brand colours: the theme colour if set, then the strong colours the page uses most.
export function findColours(html: string): string[] {
  const theme = (html.match(/<meta\b[^>]*>/gi) || []).find((t) => /theme-color/i.test(attr(t, 'name') || ''))
  const themeHex = theme ? (attr(theme, 'content') || '').match(HEX)?.[0] : undefined
  const styles = [...(html.match(/<style\b[\s\S]*?<\/style>/gi) || []), ...(html.match(/\sstyle="[^"]*"/gi) || [])].join(' ')
  const counts = new Map<string, number>()
  for (const m of styles.match(HEX) || []) {
    const hex = normaliseHex(m)
    if (isColourful(hex)) counts.set(hex, (counts.get(hex) || 0) + 1)
  }
  const ranked = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).map(([c]) => c)
  const all = [...(themeHex && isColourful(normaliseHex(themeHex)) ? [normaliseHex(themeHex)] : []), ...ranked]
  return Array.from(new Set(all)).slice(0, 2)
}

export function needsBrowser(html: string, text: string): boolean {
  const scripts = (html.match(/<script/gi) || []).length
  return text.length < 300 || (scripts >= 5 && text.length / Math.max(html.length, 1) < 0.02)
}

// Jina Reader opens the page in a real browser, for sites that only draw themselves with JavaScript.
export async function readRendered(url: string): Promise<string> {
  try {
    const res = await fetch(`https://r.jina.ai/${url}`, {
      signal: AbortSignal.timeout(20_000),
      cache: 'no-store',
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/plain', 'X-Return-Format': 'markdown' },
    })
    return res.ok ? (await readLimited(res, MAX_PAGE_BYTES)).toString('utf8') : ''
  } catch {
    return ''
  }
}

export interface WebsiteContent {
  url: string
  text: string
  colours: string[]
  logoUrls: string[]
}

export async function readWebsite(url: string): Promise<WebsiteContent> {
  let html = ''
  let finalUrl = url
  try {
    const page = await fetchPublic(url, { accept: 'text/html,application/xhtml+xml', maxBytes: MAX_PAGE_BYTES })
    if (page.ok && /html|text\/plain/i.test(page.contentType)) {
      html = page.body.toString('utf8')
      finalUrl = page.url
    }
  } catch (err) {
    if (err instanceof WebsiteError) throw err
    // Slow or picky sites still get a second try below
  }

  let text = htmlToText(html)
  if (needsBrowser(html, text)) {
    const rendered = await readRendered(finalUrl)
    if (rendered.length > text.length) text = rendered
  }
  if (text.length < 100) {
    throw new WebsiteError('We could not read enough from that website. You can fill in the details yourself.')
  }
  return { url: finalUrl, text: text.slice(0, 12_000), colours: findColours(html), logoUrls: findLogoUrls(html, finalUrl) }
}
