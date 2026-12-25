import type { GoogleBusinessConnection } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { emailFromIdToken, GoogleTokenError, googleTokenRequest, type GoogleTokens } from '@/lib/gmail'
import { ownsProduct } from '@/lib/access'
import { PlannerError } from '@/lib/planner/service'
import { decryptSecret, encryptSecret } from '@/lib/secrets'

// Connects a customer's Google Business Profile. Google approves each app for this by hand; see the README.

export const BUSINESS_SCOPE = 'https://www.googleapis.com/auth/business.manage'
const MAX_DRAFTS_PER_DAY = 100

const credentials = () => ({
  client_id: process.env.GOOGLE_BUSINESS_CLIENT_ID ?? '',
  client_secret: process.env.GOOGLE_BUSINESS_CLIENT_SECRET ?? '',
})
export const isBusinessAvailable = () => Boolean(credentials().client_id && credentials().client_secret)

export const businessRedirectUri = (requestUrl: string) => new URL('/api/google-business/callback', requestUrl).toString()

export function businessAuthUrl(state: string, redirectUri: string) {
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  url.search = new URLSearchParams({
    client_id: credentials().client_id,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: `openid email ${BUSINESS_SCOPE}`,
    access_type: 'offline',
    prompt: 'consent',
    state,
  }).toString()
  return url.toString()
}

export const exchangeBusinessCode = (code: string, redirectUri: string) =>
  googleTokenRequest(credentials(), { grant_type: 'authorization_code', code, redirect_uri: redirectUri })

const expiryOf = (tokens: GoogleTokens) => new Date(Date.now() + (tokens.expires_in ?? 3600) * 1000)

// Returns false when Google left out something we need.
export async function saveConnection(organizationId: string, tokens: GoogleTokens): Promise<boolean> {
  const email = emailFromIdToken(tokens.id_token)
  if (!email || !tokens.refresh_token) return false
  const data = {
    email,
    accessTokenEnc: encryptSecret(tokens.access_token),
    refreshTokenEnc: encryptSecret(tokens.refresh_token),
    expiresAt: expiryOf(tokens),
    expired: false,
  }
  const before = await prisma.googleBusinessConnection.findUnique({ where: { organizationId }, select: { email: true } })
  await prisma.googleBusinessConnection.upsert({
    where: { organizationId },
    create: { ...data, organizationId },
    // A different Google account manages different businesses
    update: { ...data, ...(before && before.email !== email ? { location: null } : {}) },
  })
  return true
}

export async function disconnect(organizationId: string) {
  const row = await prisma.googleBusinessConnection.findUnique({ where: { organizationId } })
  if (!row) return
  // Google cancels everything a person allowed for a whole Google Cloud project at once. When Gmail or
  // Search Console share this project, cancelling here would break those too, so only our copy is deleted.
  const project = (id: string | undefined) => (id ?? '').split('-')[0]
  const shared = [process.env.GOOGLE_CLIENT_ID, process.env.GMAIL_CLIENT_ID, process.env.YOUTUBE_CLIENT_ID]
    .some((id) => id && project(id) === project(credentials().client_id))
  if (!shared) {
    await fetch('https://oauth2.googleapis.com/revoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token: decryptSecret(row.refreshTokenEnc) }),
    }).catch(() => {})
  }
  await prisma.googleBusinessConnection.deleteMany({ where: { organizationId } })
}

const ended = () => new PlannerError('Your Google connection has ended. Please connect it again.', 409)

export async function requireConnection(organizationId: string): Promise<GoogleBusinessConnection> {
  const row = await prisma.googleBusinessConnection.findUnique({ where: { organizationId } })
  if (!row) throw new PlannerError('Connect your Google Business Profile first', 409)
  if (row.expired) throw ended()
  return row
}

export async function requireLocation(organizationId: string) {
  const row = await requireConnection(organizationId)
  if (!row.location) throw new PlannerError('Choose your business first', 409)
  return { row, location: row.location }
}

export const requireBusinessPlan = (organizationId: string) =>
  ownsProduct(organizationId, 'search').then((owned) => {
    if (!owned) throw new PlannerError('Google Business Profile is part of "Get found on Google". See More tools.', 402)
  })

async function accessToken(row: GoogleBusinessConnection, forceRefresh = false): Promise<string> {
  if (!forceRefresh && row.expiresAt.getTime() - 60_000 > Date.now()) return decryptSecret(row.accessTokenEnc)
  try {
    const tokens = await googleTokenRequest(credentials(), {
      grant_type: 'refresh_token',
      refresh_token: decryptSecret(row.refreshTokenEnc),
    })
    // updateMany, because the customer may have disconnected in the meantime
    await prisma.googleBusinessConnection.updateMany({
      where: { organizationId: row.organizationId, refreshTokenEnc: row.refreshTokenEnc },
      data: { accessTokenEnc: encryptSecret(tokens.access_token), expiresAt: expiryOf(tokens) },
    })
    return tokens.access_token
  } catch (error) {
    // invalid_grant means the person removed access; anything else may be a passing problem
    if (error instanceof GoogleTokenError && error.code === 'invalid_grant') {
      await prisma.googleBusinessConnection.updateMany({
        where: { organizationId: row.organizationId, refreshTokenEnc: row.refreshTokenEnc },
        data: { expired: true },
      })
      throw ended()
    }
    throw new PlannerError('Google could not be reached. Please try again in a few minutes.', 502)
  }
}

export async function googleApi<T>(row: GoogleBusinessConnection, url: string, method = 'GET', body?: unknown): Promise<T> {
  const call = async (token: string) => {
    try {
      return await fetch(url, {
        method,
        headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
        cache: 'no-store',
        signal: AbortSignal.timeout(20_000),
      })
    } catch {
      throw new PlannerError(
        method === 'GET'
          ? 'Google could not be reached. Please try again in a few minutes.'
          : 'Google did not answer. Check your Google profile before you try again, because it may have gone through.',
        502,
      )
    }
  }
  let res = await call(await accessToken(row))
  if (res.status === 401) res = await call(await accessToken(row, true))
  if (res.ok) return (await res.json().catch(() => ({}))) as T

  const detail = (await res.text()).slice(0, 500)
  console.error(`Google Business ${method} failed:`, res.status, detail)
  if (res.status === 404) throw new PlannerError('Google no longer has this. Please refresh the page.', 404)
  if (res.status === 429) throw new PlannerError('Google is busy right now. Please try again in a few minutes.', 429)
  if (res.status === 401 || res.status === 403) {
    throw new PlannerError('Google did not allow this. Check that your Google account still manages this business and that the business is verified.', 403)
  }
  if (res.status === 400) throw new PlannerError('Google did not accept this. Try changing the text, link or photo.', 422)
  throw new PlannerError('Google had a problem. Please try again in a few minutes.', 502)
}

// Every AI request costs money, so each workspace has a daily limit.
export async function countDraft(organizationId: string) {
  const today = new Date().toISOString().slice(0, 10)
  const counted = await prisma.$executeRaw`
    UPDATE "GoogleBusinessConnection"
    SET "draftCount" = CASE WHEN "draftDay" = ${today} THEN "draftCount" + 1 ELSE 1 END, "draftDay" = ${today}
    WHERE "organizationId" = ${organizationId} AND ("draftDay" IS DISTINCT FROM ${today} OR "draftCount" < ${MAX_DRAFTS_PER_DAY})`
  if (counted === 0) throw new PlannerError('You have used AI writing a lot today. You can still write it yourself.', 429)
}
