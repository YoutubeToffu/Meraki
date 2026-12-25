import type { AiAnswer, Source } from './types'

// The questions we ask and how we read the answers. No network here, so it can be tested.

export interface AskedBusiness {
  name: string
  industry: string | null
  area: string | null
  services: string[]
  website: string | null
}

export type Question = Pick<AiAnswer, 'question' | 'about'>

// What a customer who has never heard of the business would ask, then one question about it by name.
export function questionsFor(b: AskedBusiness): Question[] {
  const place = b.area ? ` in ${b.area}` : ''
  const kind = b.industry?.trim()
  const services = b.services.map((s) => s.trim()).filter((s) => s && s.toLowerCase() !== kind?.toLowerCase())
  const searches = [
    kind && `Which ${kind.toLowerCase()} businesses do you recommend${place}?`,
    ...services.map((s) => `Who is good for ${s.charAt(0).toLowerCase() + s.slice(1)}${place}?`),
  ].filter((q): q is string => !!q)
  return [
    ...searches.slice(0, 3).map((question) => ({ question, about: 'search' as const })),
    { question: `What do you know about ${b.name}${place}?`, about: 'business' },
  ]
}

const NOT_LETTERS = new RegExp('[^\\p{L}\\p{N}]+', 'gu')
const simple = (s: string) =>
  s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/['’]/g, '').replace(NOT_LETTERS, ' ').trim()

const shortName = (name: string) => simple(name).replace(/ (inc|llc|ltd|limited|corp|co|company|pvt ltd|gmbh)$/, '')

const hostOf = (url: string) => {
  try { return new URL(url).hostname.toLowerCase().replace(/^www\./, '') } catch { return '' }
}

export function readAnswer(q: Question, answer: string, sources: Source[], b: Pick<AskedBusiness, 'name' | 'website'>): AiAnswer {
  const name = shortName(b.name)
  const host = b.website ? hostOf(b.website) : ''
  const usesWebsite = !!host && sources.some((s) => { const h = hostOf(s.url); return h === host || h.endsWith(`.${host}`) })
  // Links are left out, because a web address can contain the name by chance
  const words = ` ${simple(answer.replace(/\]\([^)]*\)/g, ' ').replace(/https?:\/\/\S+/g, ' '))} `
  const named = name.length > 1 && words.includes(` ${name} `)
  const unique = Array.from(new Map(sources.map((s) => [s.url, s])).values())
  return { ...q, answer, named, usesWebsite, sources: unique.slice(0, 8) }
}
