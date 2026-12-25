import type { Profile } from '@/components/planner/types'

export interface ArticleItem {
  id: string
  status: 'IDEA' | 'DRAFT' | 'PUBLISHED'
  keyword: string
  title: string
  summary: string
  imageId: string | null
  publishAt: string | null
  site: string | null
  url: string | null
  busy: boolean
}

export interface ArticlesData {
  role: 'OWNER' | 'ADMIN' | 'MEMBER' | 'VIEWER'
  organizationName: string
  profile: Profile | null
  paid: boolean
  freeLeft: number
  checkoutOpen: boolean
  blogPath: string
  articles: ArticleItem[]
  wordpress: { id: string; site: string }[]
  photoIds: string[]
}

export interface ArticleText { id: string; body: string | null; html: string; picturesLeft: number; busy: boolean }

export const isScheduled = (a: Pick<ArticleItem, 'status' | 'publishAt'>) =>
  a.status === 'PUBLISHED' && !!a.publishAt && new Date(a.publishAt).getTime() > Date.now()

export const siteName = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '')

export const dateIn = (iso: string, timeZone: string) =>
  new Date(iso).toLocaleString(undefined, { timeZone, month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
