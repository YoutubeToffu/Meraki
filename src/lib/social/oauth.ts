import crypto from 'crypto'
import type { SocialPlatformId } from '@/lib/social/platforms'

// One-click "Connect" (OAuth) for social platforms, like Metricool or Buffer.
// Each provider needs its own developer app; see README "Social account connections".

export const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
export const META_GRAPH_VERSION = process.env.META_GRAPH_VERSION || 'v25.0'
// LinkedIn switches a version off about a year after its month
export const LINKEDIN_VERSION = process.env.LINKEDIN_API_VERSION || '202611'

export type ProviderId = 'linkedin' | 'meta' | 'threads' | 'x' | 'pinterest' | 'tiktok' | 'youtube'

export interface TokenSet {
  accessToken: string
  refreshToken?: string | null
  expiresAt?: Date | null
}

// An account discovered after login (a profile, a Page, a board, a channel...)
export interface DiscoveredAccount {
  platform: SocialPlatformId
  externalId: string
  displayName: string
  tokens: TokenSet
  metadata?: Record<string, string>
}

export class OAuthError extends Error {}

interface Provider {
  id: ProviderId
  label: string
  platforms: SocialPlatformId[]
  clientId: () => string
  clientSecret: () => string
  usesPkce?: boolean
  authorizeUrl(opts: { platform: SocialPlatformId; state: string; redirectUri: string; codeChallenge?: string }): string
  exchange(opts: { code: string; redirectUri: string; codeVerifier?: string }): Promise<TokenSet & { raw: any }>
  discover(tokens: TokenSet & { raw: any }, platform: SocialPlatformId): Promise<DiscoveredAccount[]>
  // Returns fresh tokens, or null when this provider cannot refresh
  refresh?(account: { accessToken: string; refreshToken: string | null }): Promise<TokenSet | null>
}

const env = (...names: string[]) => () => {
  for (const n of names) if (process.env[n]) return process.env[n] as string
  return ''
}

const expiry = (seconds: unknown) =>
  typeof seconds === 'number' && seconds > 0 ? new Date(Date.now() + seconds * 1000) : null

async function call(url: string, init: RequestInit = {}): Promise<any> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(20_000) })
  const text = await res.text()
  let data: any = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = { raw: text }
  }
  const err = data?.error
  // TikTok wraps successes in { error: { code: 'ok' } }; some token endpoints return 200 with an error
  const failed =
    !res.ok || typeof err === 'string' || (err && typeof err === 'object' && err.code && err.code !== 'ok')
  if (failed) {
    const detail = err?.message || data?.error_description || data?.message || err || text.slice(0, 200)
    throw new OAuthError(`${new URL(url).host}: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`)
  }
  return data
}

const form = (params: Record<string, string>) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams(params),
})

const basic = (id: string, secret: string) =>
  `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`

function url(base: string, params: Record<string, string | undefined>) {
  const u = new URL(base)
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.searchParams.set(k, v)
  return u.toString()
}

// ---------- LinkedIn ----------
// Company Pages need LinkedIn's Community Management API, which must be the only product on its app.
// So it has its own app and keys, and that app has no "Sign In with OpenID Connect".
const linkedinPages = () => !!process.env.LINKEDIN_PAGES_CLIENT_ID

const linkedin: Provider = {
  id: 'linkedin',
  label: 'LinkedIn',
  platforms: ['LINKEDIN'],
  clientId: () => env(linkedinPages() ? 'LINKEDIN_PAGES_CLIENT_ID' : 'LINKEDIN_CLIENT_ID')(),
  clientSecret: () => env(linkedinPages() ? 'LINKEDIN_PAGES_CLIENT_SECRET' : 'LINKEDIN_CLIENT_SECRET')(),
  authorizeUrl({ state, redirectUri }) {
    const scopes = linkedinPages()
      ? ['r_basicprofile', 'w_member_social', 'r_organization_admin', 'w_organization_social']
      : ['openid', 'profile', 'email', 'w_member_social']
    return url('https://www.linkedin.com/oauth/v2/authorization', {
      response_type: 'code',
      client_id: this.clientId(),
      redirect_uri: redirectUri,
      scope: scopes.join(' '),
      state,
    })
  },
  async exchange({ code, redirectUri }) {
    const data = await call(
      'https://www.linkedin.com/oauth/v2/accessToken',
      form({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
        client_id: this.clientId(),
        client_secret: this.clientSecret(),
      }),
    )
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? null,
      expiresAt: expiry(data.expires_in),
      raw: data,
    }
  },
  async discover(tokens) {
    const auth = { Authorization: `Bearer ${tokens.accessToken}` }
    const me = linkedinPages()
      ? await call('https://api.linkedin.com/v2/me', { headers: auth }).then((p) => ({
          sub: p.id, name: [p.localizedFirstName, p.localizedLastName].filter(Boolean).join(' '), email: '',
        }))
      : await call('https://api.linkedin.com/v2/userinfo', { headers: auth })
    const accounts: DiscoveredAccount[] = [
      {
        platform: 'LINKEDIN',
        externalId: `urn:li:person:${me.sub}`,
        displayName: me.name || me.email || 'LinkedIn profile',
        tokens,
      },
    ]
    if (linkedinPages()) {
      const headers = { ...auth, 'LinkedIn-Version': LINKEDIN_VERSION, 'X-Restli-Protocol-Version': '2.0.0' }
      try {
        const acls = await call(
          'https://api.linkedin.com/rest/organizationAcls?q=roleAssignee&role=ADMINISTRATOR&state=APPROVED',
          { headers },
        )
        for (const el of acls?.elements ?? []) {
          const urn: string = el.organization
          const id = urn?.split(':').pop()
          if (!id) continue
          let name = `Company ${id}`
          try {
            const org = await call(`https://api.linkedin.com/rest/organizations/${id}`, { headers })
            name = org.localizedName || name
          } catch {}
          accounts.push({ platform: 'LINKEDIN', externalId: urn, displayName: name, tokens })
        }
      } catch (err) {
        console.error('LinkedIn organization lookup failed:', err)
      }
    }
    return accounts
  },
  async refresh({ refreshToken }) {
    // Only apps approved for programmatic refresh receive refresh tokens
    if (!refreshToken) return null
    const data = await call(
      'https://www.linkedin.com/oauth/v2/accessToken',
      form({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        client_id: this.clientId(),
        client_secret: this.clientSecret(),
      }),
    )
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? refreshToken,
      expiresAt: expiry(data.expires_in),
    }
  },
}

// ---------- Meta: Facebook Pages + Instagram (via Facebook Login) ----------
const GRAPH = `https://graph.facebook.com/${META_GRAPH_VERSION}`

const meta: Provider = {
  id: 'meta',
  label: 'Facebook / Instagram',
  platforms: ['FACEBOOK', 'INSTAGRAM'],
  clientId: env('META_APP_ID', 'FACEBOOK_APP_ID'),
  clientSecret: env('META_APP_SECRET', 'FACEBOOK_APP_SECRET'),
  authorizeUrl({ platform, state, redirectUri }) {
    const scopes = ['pages_show_list', 'pages_read_engagement', 'pages_manage_posts', 'business_management']
    if (platform === 'INSTAGRAM') scopes.push('instagram_basic', 'instagram_content_publish')
    return url(`https://www.facebook.com/${META_GRAPH_VERSION}/dialog/oauth`, {
      client_id: this.clientId(),
      redirect_uri: redirectUri,
      state,
      response_type: 'code',
      // Apps with Facebook Login for Business keep the permissions in a saved configuration
      ...(process.env.META_LOGIN_CONFIG_ID ? { config_id: process.env.META_LOGIN_CONFIG_ID } : { scope: scopes.join(',') }),
    })
  },
  async exchange({ code, redirectUri }) {
    const short = await call(
      url(`${GRAPH}/oauth/access_token`, {
        client_id: this.clientId(),
        client_secret: this.clientSecret(),
        redirect_uri: redirectUri,
        code,
      }),
    )
    // Long-lived user token; Page tokens derived from it do not expire
    const long = await call(
      url(`${GRAPH}/oauth/access_token`, {
        grant_type: 'fb_exchange_token',
        client_id: this.clientId(),
        client_secret: this.clientSecret(),
        fb_exchange_token: short.access_token,
      }),
    )
    return { accessToken: long.access_token, expiresAt: expiry(long.expires_in), raw: long }
  },
  async discover(tokens, platform) {
    const pages: any[] = []
    let next: string | null = url(`${GRAPH}/me/accounts`, {
      fields: 'id,name,access_token,instagram_business_account{id,username}',
      limit: '100',
      access_token: tokens.accessToken,
    })
    while (next && pages.length < 500) {
      const data: any = await call(next)
      pages.push(...(data?.data ?? []))
      next = data?.paging?.next ?? null
    }
    const out: DiscoveredAccount[] = []
    for (const page of pages) {
      if (!page.access_token) continue
      const pageTokens = { accessToken: page.access_token, refreshToken: null, expiresAt: null }
      if (platform === 'FACEBOOK') {
        out.push({ platform: 'FACEBOOK', externalId: page.id, displayName: page.name, tokens: pageTokens })
      } else if (page.instagram_business_account?.id) {
        const ig = page.instagram_business_account
        out.push({
          platform: 'INSTAGRAM',
          externalId: ig.id,
          displayName: ig.username ? `@${ig.username}` : page.name,
          tokens: pageTokens,
          metadata: { pageId: page.id },
        })
      }
    }
    return out
  },
}

// ---------- Threads ----------
const threads: Provider = {
  id: 'threads',
  label: 'Threads',
  platforms: ['THREADS'],
  clientId: env('THREADS_APP_ID'),
  clientSecret: env('THREADS_APP_SECRET'),
  authorizeUrl({ state, redirectUri }) {
    return url('https://threads.net/oauth/authorize', {
      client_id: this.clientId(),
      redirect_uri: redirectUri,
      scope: 'threads_basic,threads_content_publish',
      response_type: 'code',
      state,
    })
  },
  async exchange({ code, redirectUri }) {
    const short = await call(
      'https://graph.threads.net/oauth/access_token',
      form({
        client_id: this.clientId(),
        client_secret: this.clientSecret(),
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
        code,
      }),
    )
    const long = await call(
      url('https://graph.threads.net/access_token', {
        grant_type: 'th_exchange_token',
        client_secret: this.clientSecret(),
        access_token: short.access_token,
      }),
    )
    return { accessToken: long.access_token, expiresAt: expiry(long.expires_in), raw: long }
  },
  async discover(tokens) {
    const me = await call(
      url('https://graph.threads.net/v1.0/me', { fields: 'id,username', access_token: tokens.accessToken }),
    )
    return [
      { platform: 'THREADS', externalId: me.id, displayName: me.username ? `@${me.username}` : 'Threads', tokens },
    ]
  },
  async refresh({ accessToken }) {
    // Long-lived Threads tokens (60 days) are refreshed with themselves
    const data = await call(
      url('https://graph.threads.net/refresh_access_token', {
        grant_type: 'th_refresh_token',
        access_token: accessToken,
      }),
    )
    return { accessToken: data.access_token, refreshToken: null, expiresAt: expiry(data.expires_in) }
  },
}

// ---------- X (Twitter), OAuth 2.0 with PKCE ----------
const x: Provider = {
  id: 'x',
  label: 'X',
  platforms: ['X'],
  clientId: env('X_CLIENT_ID', 'TWITTER_CLIENT_ID'),
  clientSecret: env('X_CLIENT_SECRET', 'TWITTER_CLIENT_SECRET'),
  usesPkce: true,
  authorizeUrl({ state, redirectUri, codeChallenge }) {
    return url('https://x.com/i/oauth2/authorize', {
      response_type: 'code',
      client_id: this.clientId(),
      redirect_uri: redirectUri,
      scope: 'tweet.read tweet.write users.read media.write offline.access',
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
    })
  },
  async exchange({ code, redirectUri, codeVerifier }) {
    const req = form({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
      code_verifier: codeVerifier ?? '',
      client_id: this.clientId(),
    })
    const data = await call('https://api.x.com/2/oauth2/token', {
      ...req,
      headers: { ...req.headers, Authorization: basic(this.clientId(), this.clientSecret()) },
    })
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? null,
      expiresAt: expiry(data.expires_in),
      raw: data,
    }
  },
  async discover(tokens) {
    const me = await call('https://api.x.com/2/users/me', {
      headers: { Authorization: `Bearer ${tokens.accessToken}` },
    })
    const username = me?.data?.username
    return [{ platform: 'X', externalId: username, displayName: `@${username}`, tokens }]
  },
  async refresh({ refreshToken }) {
    if (!refreshToken) return null
    const req = form({ grant_type: 'refresh_token', refresh_token: refreshToken, client_id: this.clientId() })
    const data = await call('https://api.x.com/2/oauth2/token', {
      ...req,
      headers: { ...req.headers, Authorization: basic(this.clientId(), this.clientSecret()) },
    })
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? refreshToken,
      expiresAt: expiry(data.expires_in),
    }
  },
}

// ---------- Pinterest (one account per board) ----------
const pinterest: Provider = {
  id: 'pinterest',
  label: 'Pinterest',
  platforms: ['PINTEREST'],
  clientId: env('PINTEREST_APP_ID'),
  clientSecret: env('PINTEREST_APP_SECRET'),
  authorizeUrl({ state, redirectUri }) {
    return url('https://www.pinterest.com/oauth/', {
      client_id: this.clientId(),
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'boards:read,pins:read,pins:write,user_accounts:read',
      state,
    })
  },
  async exchange({ code, redirectUri }) {
    const req = form({ grant_type: 'authorization_code', code, redirect_uri: redirectUri })
    const data = await call('https://api.pinterest.com/v5/oauth/token', {
      ...req,
      headers: { ...req.headers, Authorization: basic(this.clientId(), this.clientSecret()) },
    })
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? null,
      expiresAt: expiry(data.expires_in),
      raw: data,
    }
  },
  async discover(tokens) {
    const headers = { Authorization: `Bearer ${tokens.accessToken}` }
    const me = await call('https://api.pinterest.com/v5/user_account', { headers })
    const boards = await call('https://api.pinterest.com/v5/boards?page_size=50', { headers })
    return (boards?.items ?? []).map((b: any) => ({
      platform: 'PINTEREST' as const,
      externalId: `${me.username}/${b.id}`,
      displayName: `${me.username} / ${b.name}`,
      tokens,
      metadata: { boardId: String(b.id) },
    }))
  },
  async refresh({ refreshToken }) {
    if (!refreshToken) return null
    const req = form({ grant_type: 'refresh_token', refresh_token: refreshToken })
    const data = await call('https://api.pinterest.com/v5/oauth/token', {
      ...req,
      headers: { ...req.headers, Authorization: basic(this.clientId(), this.clientSecret()) },
    })
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? refreshToken,
      expiresAt: expiry(data.expires_in),
    }
  },
}

// ---------- TikTok ----------
const tiktok: Provider = {
  id: 'tiktok',
  label: 'TikTok',
  platforms: ['TIKTOK'],
  clientId: env('TIKTOK_CLIENT_KEY'),
  clientSecret: env('TIKTOK_CLIENT_SECRET'),
  authorizeUrl({ state, redirectUri }) {
    return url('https://www.tiktok.com/v2/auth/authorize/', {
      client_key: this.clientId(),
      response_type: 'code',
      scope: 'user.info.basic,video.publish',
      redirect_uri: redirectUri,
      state,
    })
  },
  async exchange({ code, redirectUri }) {
    const data = await call(
      'https://open.tiktokapis.com/v2/oauth/token/',
      form({
        client_key: this.clientId(),
        client_secret: this.clientSecret(),
        code,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
      }),
    )
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? null,
      expiresAt: expiry(data.expires_in),
      raw: data,
    }
  },
  async discover(tokens) {
    const info = await call('https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name', {
      headers: { Authorization: `Bearer ${tokens.accessToken}` },
    })
    const user = info?.data?.user ?? {}
    return [
      {
        platform: 'TIKTOK',
        externalId: user.open_id,
        displayName: user.display_name || 'TikTok',
        tokens,
      },
    ]
  },
  async refresh({ refreshToken }) {
    if (!refreshToken) return null
    const data = await call(
      'https://open.tiktokapis.com/v2/oauth/token/',
      form({
        client_key: this.clientId(),
        client_secret: this.clientSecret(),
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
      }),
    )
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? refreshToken,
      expiresAt: expiry(data.expires_in),
    }
  },
}

// ---------- YouTube (Google) ----------
const youtube: Provider = {
  id: 'youtube',
  label: 'YouTube',
  platforms: ['YOUTUBE'],
  clientId: env('YOUTUBE_CLIENT_ID', 'GOOGLE_CLIENT_ID'),
  clientSecret: env('YOUTUBE_CLIENT_SECRET', 'GOOGLE_CLIENT_SECRET'),
  authorizeUrl({ state, redirectUri }) {
    return url('https://accounts.google.com/o/oauth2/v2/auth', {
      client_id: this.clientId(),
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: [
        'https://www.googleapis.com/auth/youtube.upload',
        'https://www.googleapis.com/auth/youtube.readonly',
      ].join(' '),
      access_type: 'offline',
      prompt: 'consent',
      include_granted_scopes: 'true',
      state,
    })
  },
  async exchange({ code, redirectUri }) {
    const data = await call(
      'https://oauth2.googleapis.com/token',
      form({
        code,
        client_id: this.clientId(),
        client_secret: this.clientSecret(),
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    )
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? null,
      expiresAt: expiry(data.expires_in),
      raw: data,
    }
  },
  async discover(tokens) {
    const data = await call('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', {
      headers: { Authorization: `Bearer ${tokens.accessToken}` },
    })
    return (data?.items ?? []).map((c: any) => ({
      platform: 'YOUTUBE' as const,
      externalId: c.id,
      displayName: c.snippet?.title || 'YouTube channel',
      tokens,
    }))
  },
  async refresh({ refreshToken }) {
    if (!refreshToken) return null
    const data = await call(
      'https://oauth2.googleapis.com/token',
      form({
        client_id: this.clientId(),
        client_secret: this.clientSecret(),
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
      }),
    )
    return { accessToken: data.access_token, refreshToken, expiresAt: expiry(data.expires_in) }
  },
}

export const PROVIDERS: Record<ProviderId, Provider> = { linkedin, meta, threads, x, pinterest, tiktok, youtube }

export function providerFor(platform: SocialPlatformId): Provider | null {
  return Object.values(PROVIDERS).find((p) => p.platforms.includes(platform)) ?? null
}

export function isProviderId(value: string): value is ProviderId {
  return value in PROVIDERS
}

export const isConfigured = (p: Provider) => !!p.clientId() && !!p.clientSecret()

export const redirectUriFor = (id: ProviderId) => `${APP_URL}/api/social/oauth/${id}/callback`

// Platforms whose Connect button is ready (developer app keys present)
export function oauthPlatforms(): SocialPlatformId[] {
  return Object.values(PROVIDERS)
    .filter(isConfigured)
    .flatMap((p) => p.platforms)
}

export function pkcePair() {
  const verifier = crypto.randomBytes(32).toString('base64url')
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url')
  return { verifier, challenge }
}

export const OAUTH_COOKIE = 'social_oauth'
