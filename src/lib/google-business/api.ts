import type { GoogleBusinessConnection } from '@prisma/client'
import { googleApi } from '@/lib/google-business/connection'
import { PlannerError } from '@/lib/planner/service'

const ACCOUNTS_URL = 'https://mybusinessaccountmanagement.googleapis.com/v1/accounts'
const INFO_URL = 'https://mybusinessbusinessinformation.googleapis.com/v1'
// Reviews and updates are only in this older API. Google's newer reviews API is still a test version (December 2026).
const V4_URL = 'https://mybusiness.googleapis.com/v4'
const MAX_PAGES = 5

export interface Location {
  id: string // "accounts/1/locations/2"
  title: string
  address: string
  reviewLink: string | null
  website: string | null
}

/** What GET /api/google-business answers. */
export interface BusinessStatus {
  available: boolean
  paid: boolean
  checkoutOpen: boolean
  canManage: boolean
  canWrite: boolean
  connected: boolean
  expired: boolean
  email: string | null
  location: Location | null
  problem: string | null
}

interface RawLocation {
  name: string
  title?: string
  websiteUri?: string
  storefrontAddress?: { addressLines?: string[]; locality?: string }
  metadata?: { newReviewUri?: string }
}
const READ_MASK = 'name,title,websiteUri,storefrontAddress,metadata'

const toLocation = (account: string, raw: RawLocation): Location => ({
  id: `${account}/${raw.name}`,
  title: raw.title || 'Your business',
  address: [...(raw.storefrontAddress?.addressLines ?? []), raw.storefrontAddress?.locality].filter(Boolean).join(', '),
  reviewLink: raw.metadata?.newReviewUri ?? null,
  website: raw.websiteUri ?? null,
})

async function allPages<T>(row: GoogleBusinessConnection, url: string, key: string): Promise<T[]> {
  const found: T[] = []
  let pageToken = ''
  for (let page = 0; page < MAX_PAGES; page++) {
    const next = new URL(url)
    if (pageToken) next.searchParams.set('pageToken', pageToken)
    const data = await googleApi<Record<string, unknown> & { nextPageToken?: string }>(row, next.toString())
    found.push(...((data[key] as T[] | undefined) ?? []))
    if (!data.nextPageToken) break
    pageToken = data.nextPageToken
  }
  return found
}

export async function listLocations(row: GoogleBusinessConnection): Promise<Location[]> {
  const accounts = await allPages<{ name: string }>(row, ACCOUNTS_URL, 'accounts')
  const lists = await Promise.all(
    accounts.map(async ({ name }) =>
      (await allPages<RawLocation>(row, `${INFO_URL}/${name}/locations?readMask=${READ_MASK}&pageSize=100`, 'locations'))
        .map((l) => toLocation(name, l)),
    ),
  )
  // The same business can appear under a person and under a group they belong to
  const byLocation = new Map(lists.flat().reverse().map((l) => [l.id.split('/').slice(2).join('/'), l]))
  return Array.from(byLocation.values()).sort((a, b) => a.title.localeCompare(b.title))
}

export async function getLocation(row: GoogleBusinessConnection, id: string): Promise<Location> {
  const [, account, location] = id.match(/^(accounts\/[^/]+)\/(locations\/[^/]+)$/) ?? []
  if (!location) throw new PlannerError('Choose your business first', 409)
  return toLocation(account, await googleApi<RawLocation>(row, `${INFO_URL}/${location}?readMask=${READ_MASK}`))
}

// ── Reviews ──────────────────────────────────────────────────────────

const STARS: Record<string, number> = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 }

export interface Review {
  id: string
  author: string
  stars: number
  comment: string
  updatedAt: string
  reply: { comment: string; updatedAt: string; rejected: boolean } | null
}

interface RawReview {
  reviewId: string
  reviewer?: { displayName?: string; isAnonymous?: boolean }
  starRating?: string
  comment?: string
  updateTime?: string
  reviewReply?: { comment?: string; updateTime?: string; reviewReplyState?: string }
}

const toReview = (raw: RawReview): Review => ({
  id: raw.reviewId,
  author: raw.reviewer?.displayName || 'A Google user',
  stars: STARS[raw.starRating ?? ''] ?? 0,
  comment: raw.comment ?? '',
  updatedAt: raw.updateTime ?? '',
  reply: raw.reviewReply
    ? {
        comment: raw.reviewReply.comment ?? '',
        updatedAt: raw.reviewReply.updateTime ?? '',
        rejected: raw.reviewReply.reviewReplyState === 'REJECTED',
      }
    : null,
})

export interface ReviewPage {
  reviews: Review[]
  average: number | null
  total: number
  next: string | null
}

export async function listReviews(row: GoogleBusinessConnection, location: string, pageToken?: string): Promise<ReviewPage> {
  const url = new URL(`${V4_URL}/${location}/reviews`)
  url.searchParams.set('pageSize', '50')
  url.searchParams.set('orderBy', 'updateTime desc')
  if (pageToken) url.searchParams.set('pageToken', pageToken)
  const data = await googleApi<{ reviews?: RawReview[]; averageRating?: number; totalReviewCount?: number; nextPageToken?: string }>(row, url.toString())
  return {
    reviews: (data.reviews ?? []).map(toReview),
    average: data.averageRating ?? null,
    total: data.totalReviewCount ?? 0,
    next: data.nextPageToken || null,
  }
}

const reviewUrl = (location: string, id: string) => `${V4_URL}/${location}/reviews/${encodeURIComponent(id)}`

export const getReview = async (row: GoogleBusinessConnection, location: string, id: string) =>
  toReview(await googleApi<RawReview>(row, reviewUrl(location, id)))

export const sendReply = (row: GoogleBusinessConnection, location: string, id: string, comment: string) =>
  googleApi(row, `${reviewUrl(location, id)}/reply`, 'PUT', { comment })

export const deleteReply = (row: GoogleBusinessConnection, location: string, id: string) =>
  googleApi(row, `${reviewUrl(location, id)}/reply`, 'DELETE')

// ── Updates ──────────────────────────────────────────────────────────

export type UpdateState = 'live' | 'checking' | 'rejected'
export interface Update {
  id: string
  text: string
  createdAt: string
  state: UpdateState
  link: string | null
}

interface RawUpdate {
  name: string
  summary?: string
  createTime?: string
  state?: string
  searchUrl?: string
}

const toUpdate = (raw: RawUpdate): Update => ({
  id: raw.name,
  text: raw.summary ?? '',
  createdAt: raw.createTime ?? '',
  state: raw.state === 'LIVE' ? 'live' : raw.state === 'REJECTED' ? 'rejected' : 'checking',
  link: raw.searchUrl ?? null,
})

export async function listUpdates(row: GoogleBusinessConnection, location: string): Promise<Update[]> {
  const data = await googleApi<{ localPosts?: RawUpdate[] }>(row, `${V4_URL}/${location}/localPosts?pageSize=20`)
  return (data.localPosts ?? []).map(toUpdate)
}

export interface NewUpdate {
  text: string
  photoUrl: string | null
  button: 'none' | 'link' | 'call'
  link: string | null
}

export async function publishUpdate(row: GoogleBusinessConnection, location: string, update: NewUpdate): Promise<Update> {
  return toUpdate(
    await googleApi<RawUpdate>(row, `${V4_URL}/${location}/localPosts`, 'POST', {
      languageCode: 'en',
      topicType: 'STANDARD',
      summary: update.text,
      ...(update.button === 'link' ? { callToAction: { actionType: 'LEARN_MORE', url: update.link } } : {}),
      ...(update.button === 'call' ? { callToAction: { actionType: 'CALL' } } : {}),
      ...(update.photoUrl ? { media: [{ mediaFormat: 'PHOTO', sourceUrl: update.photoUrl }] } : {}),
    }),
  )
}
