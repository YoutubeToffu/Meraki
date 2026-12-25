import type { PlannerPlatform } from '@/lib/planner/platforms'
import type { CardSpec } from '@/lib/planner/card'

export interface Profile {
  website: string | null
  name: string
  industry: string | null
  description: string
  services: string[]
  area: string | null
  audience: string | null
  tone: string
  promotions: string | null
  primaryColor: string
  accentColor: string
  logoId: string | null
  platforms: PlannerPlatform[]
  accountIds: string[]
  postsPerWeek: number
  postTime: string
  timezone: string
}

export interface Account {
  id: string
  platform: PlannerPlatform
  displayName: string
  status: string
}

export interface PlanItem {
  id: string
  theme: string
  headline: string
  subline: string | null
  platforms: PlannerPlatform[]
  texts: Partial<Record<PlannerPlatform, string>>
  cardId: string | null
  card: CardSpec | null
  pictureVersion: string
  post: {
    id: string
    status: string
    scheduledAt: string | null
    approvedAt: string | null
    updatedAt: string
    targets: { id: string; status: string; lastError: string | null; externalUrl: string | null; account: Account }[]
  }
}

export interface PlannerData {
  role: 'OWNER' | 'ADMIN' | 'MEMBER' | 'VIEWER'
  organizationName: string
  profile: Profile | null
  paid: boolean
  freePosts: number
  checkoutOpen: boolean
  hasPlan: boolean
  topics: { day: string; theme: string; headline: string }[]
  generating: boolean
  items: PlanItem[]
  accounts: Account[]
  chosenAccounts: Partial<Record<PlannerPlatform, string>>
  connectable: PlannerPlatform[]
  photoIds: string[]
  automaticPublishing: boolean
}

export async function plannerApi<T = unknown>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(json.error || 'Something went wrong. Please try again.')
  return json.data as T
}

export const sendJson = <T = unknown>(url: string, method: string, body: unknown) =>
  plannerApi<T>(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

export const pictureUrl = (id: string, version?: string) =>
  `/api/media/${id}.jpg${version ? `?v=${encodeURIComponent(version)}` : ''}`

// Every picture of a post, in order
export const postPictures = (item: PlanItem) =>
  item.cardId ? [item.cardId, ...(item.card?.slides ?? []).map((_, i) => `${item.cardId}-${i + 2}`)] : []

export type PostState = 'review' | 'approved' | 'missed' | 'publishing' | 'published' | 'failed'

const HOUR_MS = 60 * 60 * 1000

export function postState(item: PlanItem, automaticPublishing: boolean): PostState {
  const { status, scheduledAt } = item.post
  if (status === 'PUBLISHED') return 'published'
  if (status === 'PUBLISHING') return 'publishing'
  if (status === 'FAILED' || status === 'PARTIALLY_PUBLISHED') return 'failed'
  if (status !== 'SCHEDULED') return 'review'
  // Leave time for a normal publishing run and its retries before calling a post missed
  const grace = automaticPublishing && item.post.targets.length > 0 ? 24 * HOUR_MS : 0
  return scheduledAt && new Date(scheduledAt).getTime() + grace < Date.now() ? 'missed' : 'approved'
}

export const STATE_LABELS: Record<PostState, { label: string; style: string }> = {
  review: { label: 'To review', style: 'bg-amber-100 text-amber-800' },
  approved: { label: 'Approved', style: 'bg-blue-100 text-blue-800' },
  missed: { label: 'Not posted', style: 'bg-orange-100 text-orange-800' },
  publishing: { label: 'Posting now', style: 'bg-indigo-100 text-indigo-800' },
  published: { label: 'Posted', style: 'bg-green-100 text-green-800' },
  failed: { label: 'Failed', style: 'bg-red-100 text-red-800' },
}

// Large phone photos are over the upload limit, so they are made smaller in the browser first.
export async function shrinkPicture(file: File, type: 'image/jpeg' | 'image/png'): Promise<Blob> {
  const unreadable = new Error('We could not read that picture. Try a JPG or PNG.')
  const url = URL.createObjectURL(file)
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(unreadable)
      el.src = url
    })
    const width = image.naturalWidth || 600
    const height = image.naturalHeight || 600
    const scale = Math.min(1, 1600 / Math.max(width, height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(width * scale))
    canvas.height = Math.max(1, Math.round(height * scale))
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
    return await new Promise((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(unreadable)), type, 0.88),
    )
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function uploadPicture(file: File, kind: 'logo' | 'photo'): Promise<string> {
  // PNG keeps a logo's see-through background
  const body = await shrinkPicture(file, kind === 'logo' ? 'image/png' : 'image/jpeg')
  const { id } = await plannerApi<{ id: string }>(`/api/planner/photos?kind=${kind}`, { method: 'POST', body })
  return id
}
