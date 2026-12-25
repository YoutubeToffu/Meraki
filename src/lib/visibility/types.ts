// What each kind of check saves in VisibilityCheck.result

export type FindingGroup = 'google' | 'customers' | 'ai'

export interface Finding {
  id: string
  group: FindingGroup
  ok: boolean
  important: boolean
  title: string
  why?: string // only when there is something to fix
  fix?: string
  details?: string[] // for example, the broken addresses
  copy?: { label: string; text: string } // ready to paste
}

export interface WebsiteResult {
  url: string
  findings: Finding[]
}

export interface Source {
  title: string
  url: string
}

export interface AiAnswer {
  question: string
  about: 'search' | 'business' // 'business' asks about the customer by name, so being named there means nothing
  answer: string
  named: boolean
  usesWebsite: boolean
  sources: Source[]
}

export interface AiResult {
  answers: AiAnswer[]
}

export interface Place {
  id: string
  name: string
  address: string
  lat: number
  lng: number
}

export interface MapsResult {
  term: string
  place: Place
  spots: { name: string; rank: number | null }[] // north-west to south-east, row by row
}

export interface CheckView<T> {
  id: string
  target: string
  createdAt: string
  result: T
}

export interface KindView<T> {
  latest: CheckView<T> | null
  previous: CheckView<T> | null
  running: boolean
  nextAt: string | null // when the next check is allowed, or null for now
}

export interface VisibilityData {
  canRun: boolean
  paid: boolean
  weekly: boolean
  mapsOn: boolean
  profile: { name: string; website: string | null; industry: string | null; area: string | null } | null
  website: KindView<WebsiteResult>
  ai: KindView<AiResult>
  maps: KindView<MapsResult>
}
