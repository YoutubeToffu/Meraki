import type { SocialAccount } from '@prisma/client'
import { z } from 'zod'
import { decryptSecret } from '@/lib/secrets'
import { PlannerError } from '@/lib/planner/service'
import { attr, fetchPublic, sendPublic } from '@/lib/website'

// WordPress has its own "allow this app" page. It gives us a password made only for GrowZen AI,
// which the customer can cancel in WordPress at any time.

export interface WordPressSite {
  site: string // the address visitors use; also SocialAccount.externalId
  api: string // where its REST API starts
  authorize: string // its "allow this app" page
}

const NOT_WORDPRESS = 'We could not find WordPress at that address. If your website is not made with WordPress, use the blog we host for you.'

const rootSchema = z.object({
  home: z.string().optional(),
  url: z.string().optional(),
  namespaces: z.array(z.string()),
  // An empty list when it is switched off
  authentication: z
    .object({ 'application-passwords': z.object({ endpoints: z.object({ authorization: z.string() }) }) })
    .optional()
    .catch(undefined),
})

// Sites with simple addresses use /?rest_route=/ instead of /wp-json/
function endpoint(api: string, path: string, query: Record<string, string> = {}): string {
  const url = new URL(api)
  if (url.searchParams.has('rest_route')) url.searchParams.set('rest_route', `/${path}`)
  else url.pathname = `${url.pathname.replace(/\/+$/, '')}/${path}`
  for (const [k, v] of Object.entries(query)) url.searchParams.set(k, v)
  return url.toString()
}

export async function findWordPress(address: string): Promise<WordPressSite> {
  const page = await fetchPublic(address, { accept: 'text/html', maxBytes: 2 * 1024 * 1024 })
  const html = page.body.toString('utf8')
  const linked = (html.match(/<link\b[^>]*>/gi) || []).find((t) => attr(t, 'rel') === 'https://api.w.org/')
  const here = new URL(page.url)
  const base = `${here.origin}${here.pathname.replace(/\/+$/, '')}`
  const guesses = [linked && attr(linked, 'href'), `${base}/wp-json/`, `${base}/?rest_route=/`, `${here.origin}/wp-json/`]
  for (const guess of Array.from(new Set(guesses))) {
    if (!guess || !URL.canParse(guess, page.url)) continue
    const found = await readRoot(new URL(guess, page.url).toString())
    if (found) return found
  }
  throw new PlannerError(NOT_WORDPRESS, 422)
}

async function readRoot(url: string): Promise<WordPressSite | null> {
  let api = url
  let root: z.infer<typeof rootSchema>
  try {
    const res = await fetchPublic(url, { accept: 'application/json', maxBytes: 3 * 1024 * 1024 })
    api = res.url
    root = rootSchema.parse(JSON.parse(res.body.toString('utf8')))
  } catch {
    return null
  }
  if (!root.namespaces.includes('wp/v2')) return null
  const site = (root.home || root.url || '').replace(/\/+$/, '')
  if (!site.startsWith('https://') || !api.startsWith('https://')) {
    throw new PlannerError('Your WordPress site needs a secure address (https) before we can connect to it. Your web host can switch that on.', 422)
  }
  const authorize = root.authentication?.['application-passwords'].endpoints.authorization
  if (!authorize?.startsWith('https://')) {
    throw new PlannerError('Your WordPress site has connecting apps ("Application Passwords") switched off. Ask whoever looks after your website to switch it on.', 422)
  }
  return { site, api, authorize }
}

export interface WordPressLogin { api: string; username: string; password: string }

class WordPressGoneError extends PlannerError {}
export const isGone = (err: unknown) => err instanceof WordPressGoneError
class WordPressRefusedError extends PlannerError {}
export const isRefused = (err: unknown) => err instanceof WordPressRefusedError

async function call(login: WordPressLogin, path: string, init: RequestInit = {}, query?: Record<string, string>): Promise<Record<string, unknown>> {
  let res: Awaited<ReturnType<typeof sendPublic>>
  try {
    res = await sendPublic(endpoint(login.api, path, query), {
      ...init,
      headers: { Authorization: `Basic ${Buffer.from(`${login.username}:${login.password}`).toString('base64')}`, ...(init.headers as Record<string, string> | undefined) },
    })
  } catch (err) {
    console.error('WordPress could not be reached:', err)
    throw new PlannerError('Your WordPress site did not answer. Please try again in a minute.', 502)
  }
  let data: Record<string, unknown> | null = null
  try { data = JSON.parse(res.body.toString('utf8')) } catch { /* handled below */ }
  if (res.ok && data) return data
  if (res.status === 401) throw new WordPressRefusedError('WordPress no longer accepts our connection. Please connect it again.', 409)
  if (res.status === 403) throw new PlannerError('This WordPress user is not allowed to do that, or a security plugin blocked us. Connect with an Administrator or Editor.', 409)
  if (res.status === 404 || res.status === 410) throw new WordPressGoneError('That post is no longer on your WordPress site.', 409)
  console.error(`WordPress answered ${res.status} to ${path}`)
  const reason = typeof data?.message === 'string' ? ` It said: ${data.message.replace(/<[^>]+>/g, '').slice(0, 200)}` : ''
  throw new PlannerError(`Your WordPress site could not do that.${reason}`, 502)
}

const sendTo = (login: WordPressLogin, path: string, body: unknown) =>
  call(login, path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

export async function canPublish(login: WordPressLogin): Promise<boolean> {
  const me = await call(login, 'wp/v2/users/me', {}, { context: 'edit' })
  return (me.capabilities as Record<string, boolean> | undefined)?.publish_posts === true
}

export function loginOf(account: Pick<SocialAccount, 'accessTokenEnc' | 'metadata' | 'externalId'>): WordPressLogin {
  const meta = (account.metadata ?? {}) as { username?: string; api?: string }
  return {
    api: meta.api || `${account.externalId.replace(/\/+$/, '')}/wp-json/`,
    username: meta.username || '',
    password: decryptSecret(account.accessTokenEnc),
  }
}

const numberId = (data: Record<string, unknown>) => {
  if (typeof data.id !== 'number') throw new PlannerError('Your WordPress site gave an answer we did not understand.', 502)
  return data.id
}

// An empty draft first. If the site then stops answering, a retry finishes this draft, so nothing is published twice.
export const createDraft = async (login: WordPressLogin, title: string) =>
  numberId(await sendTo(login, 'wp/v2/posts', { title, status: 'draft' }))

export async function uploadImage(login: WordPressLogin, image: { data: Buffer; mimeType: string; name: string; alt: string }): Promise<number> {
  const id = numberId(
    await call(login, 'wp/v2/media', {
      method: 'POST',
      headers: { 'Content-Type': image.mimeType, 'Content-Disposition': `attachment; filename="${image.name}.jpg"` },
      body: new Uint8Array(image.data),
    }),
  )
  if (image.alt) await sendTo(login, `wp/v2/media/${id}`, { alt_text: image.alt })
  return id
}

export interface WordPressPost {
  title?: string
  content?: string
  excerpt?: string
  slug?: string
  featured_media?: number
  status?: 'publish' | 'future' | 'draft'
  date_gmt?: string
}

export async function updatePost(login: WordPressLogin, id: number, post: WordPressPost): Promise<string | null> {
  const data = await sendTo(login, `wp/v2/posts/${id}`, post)
  if (data.status === 'trash') throw new WordPressGoneError('That post is in the trash on your WordPress site.', 409)
  return typeof data.link === 'string' ? data.link : null
}

// What we remember, encrypted in a cookie, while the customer is on their own WordPress site
export const WORDPRESS_COOKIE = 'wordpress_connect'
export interface WordPressHandover {
  state: string
  organizationId: string
  site: string
  api: string
  articleId?: string
}
