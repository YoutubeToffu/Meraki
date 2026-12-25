import { prisma } from '@/lib/prisma'
import { decryptSecret, encryptSecret } from '@/lib/secrets'
import type { MailClient, OutgoingEmail } from '@/lib/email-config'
import { buildMimeMessage } from '@/lib/mime'

// Send-only: GrowZen AI never asks to read the mailbox.
export const GMAIL_SEND_SCOPE = 'https://www.googleapis.com/auth/gmail.send'
const SEND_URL = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send'

// Keeps a customer's own mailbox safe from being flagged for bulk sending.
export const GMAIL_DAILY_LIMIT = 50

export const GMAIL_EXPIRED_MESSAGE = 'Your Gmail connection has ended. Connect it again in Settings → Email.'

// Separate from GOOGLE_CLIENT_ID (Search Console), because Google reviews each app's permissions on their own.
const clientId = () => process.env.GMAIL_CLIENT_ID ?? ''
const clientSecret = () => process.env.GMAIL_CLIENT_SECRET ?? ''
export const isGmailAvailable = () => Boolean(clientId() && clientSecret())

// Google only accepts addresses registered for the app, so using the current site's address is safe.
export const gmailRedirectUri = (requestUrl: string) => new URL('/api/gmail/callback', requestUrl).toString()

export function buildGmailAuthUrl(state: string, redirectUri: string) {
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  url.searchParams.set('client_id', clientId())
  url.searchParams.set('redirect_uri', redirectUri)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('scope', `openid email ${GMAIL_SEND_SCOPE}`)
  url.searchParams.set('access_type', 'offline')
  url.searchParams.set('prompt', 'consent')
  url.searchParams.set('state', state)
  return url.toString()
}

export interface GoogleTokens {
  access_token: string
  refresh_token?: string
  expires_in?: number
  scope?: string
  id_token?: string
}

export class GoogleTokenError extends Error {
  constructor(public code: string) {
    super(`Google token request failed: ${code}`)
  }
}

export async function googleTokenRequest(
  credentials: { client_id: string; client_secret: string },
  params: Record<string, string>,
): Promise<GoogleTokens> {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ ...credentials, ...params }),
    cache: 'no-store',
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new GoogleTokenError(String(body.error || res.status))
  return body
}

const tokenRequest = (params: Record<string, string>) =>
  googleTokenRequest({ client_id: clientId(), client_secret: clientSecret() }, params)

export const exchangeGmailCode = (code: string, redirectUri: string) =>
  tokenRequest({ grant_type: 'authorization_code', code, redirect_uri: redirectUri })

// The ID token comes straight from Google over HTTPS, so its contents can be read without checking the signature.
export function emailFromIdToken(idToken: string | undefined): string | null {
  try {
    const claims = JSON.parse(Buffer.from((idToken ?? '').split('.')[1], 'base64url').toString('utf8'))
    return typeof claims.email === 'string' ? claims.email : null
  } catch {
    return null
  }
}

const gmailKey = (organizationId: string) => ({ organizationId_type: { organizationId, type: 'GMAIL' as const } })

export interface GmailStatus {
  available: boolean
  connected: boolean
  expired: boolean
  email: string | null
}

export async function getGmailStatus(organizationId: string): Promise<GmailStatus> {
  const row = await prisma.integration.findUnique({
    where: gmailKey(organizationId),
    select: { status: true, settings: true },
  })
  return {
    available: isGmailAvailable(),
    connected: row?.status === 'CONNECTED',
    expired: row?.status === 'EXPIRED',
    email: (row?.settings as { email?: string } | null)?.email ?? null,
  }
}

export async function saveGmailConnection(organizationId: string, email: string, tokens: GoogleTokens) {
  const data = {
    status: 'CONNECTED' as const,
    accessToken: encryptSecret(tokens.access_token),
    refreshToken: encryptSecret(tokens.refresh_token!),
    expiresAt: new Date(Date.now() + (tokens.expires_in ?? 3600) * 1000),
    settings: { email },
  }
  await prisma.integration.upsert({
    where: gmailKey(organizationId),
    update: data,
    create: { ...data, type: 'GMAIL', name: 'Gmail', organizationId },
  })
}

export async function disconnectGmail(organizationId: string) {
  const row = await prisma.integration.findUnique({ where: gmailKey(organizationId) })
  if (!row) return
  if (row.refreshToken) {
    // Best effort: also remove the permission on Google's side
    await fetch('https://oauth2.googleapis.com/revoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token: decryptSecret(row.refreshToken) }),
    }).catch(() => {})
  }
  await prisma.integration.delete({ where: { id: row.id } })
}

const markExpired = (id: string) => prisma.integration.update({ where: { id }, data: { status: 'EXPIRED' } })

async function getGmailAccessToken(organizationId: string, forceRefresh = false): Promise<string> {
  const row = await prisma.integration.findUnique({ where: gmailKey(organizationId) })
  if (!row || row.status !== 'CONNECTED' || !row.accessToken || !row.refreshToken) {
    throw new Error(GMAIL_EXPIRED_MESSAGE)
  }
  if (!forceRefresh && row.expiresAt && row.expiresAt.getTime() - 60_000 > Date.now()) {
    return decryptSecret(row.accessToken)
  }
  try {
    const tokens = await tokenRequest({ grant_type: 'refresh_token', refresh_token: decryptSecret(row.refreshToken) })
    await prisma.integration.update({
      where: { id: row.id },
      data: {
        accessToken: encryptSecret(tokens.access_token),
        expiresAt: new Date(Date.now() + (tokens.expires_in ?? 3600) * 1000),
      },
    })
    return tokens.access_token
  } catch (error) {
    // invalid_grant means the person removed access; anything else may be a passing problem
    if (error instanceof GoogleTokenError && error.code === 'invalid_grant') {
      await markExpired(row.id)
      throw new Error(GMAIL_EXPIRED_MESSAGE)
    }
    throw new Error('Google could not be reached. Please try again in a few minutes.')
  }
}

export async function gmailRemainingToday(organizationId: string): Promise<number> {
  const sent = await prisma.email.count({
    where: { sentAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }, lead: { organizationId } },
  })
  return Math.max(0, GMAIL_DAILY_LIMIT - sent)
}

export function createGmailClient(organizationId: string): MailClient {
  const post = (token: string, raw: string) =>
    fetch(SEND_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ raw }),
      cache: 'no-store',
    })

  return {
    emails: {
      async send(email: OutgoingEmail) {
        try {
          if ((await gmailRemainingToday(organizationId)) <= 0) {
            return { data: null, error: { message: `You have reached today's limit of ${GMAIL_DAILY_LIMIT} emails.` } }
          }
          const raw = Buffer.from(buildMimeMessage(email)).toString('base64url')
          let res = await post(await getGmailAccessToken(organizationId), raw)
          if (res.status === 401) res = await post(await getGmailAccessToken(organizationId, true), raw)
          if (!res.ok) {
            console.error('Gmail send failed:', res.status, (await res.text()).slice(0, 300))
            const message =
              res.status === 429
                ? 'Gmail is limiting how fast you can send. Please try again later.'
                : res.status === 401 || res.status === 403
                ? 'Gmail did not allow this email. Try connecting Gmail again in Settings → Email.'
                : 'Gmail could not send this email. Please try again.'
            return { data: null, error: { message } }
          }
          const body = await res.json()
          return { data: { id: String(body.id) }, error: null }
        } catch (error) {
          return { data: null, error: { message: error instanceof Error ? error.message : 'Gmail could not send this email.' } }
        }
      },
    },
  }
}
