import { PlannerError } from '@/lib/planner/service'
import type { MapsResult, Place } from '@/lib/visibility/types'

// Google Maps results as seen from different spots, bought from DataForSEO: $0.002 a search, 9 searches a check.
// Off until both keys are set.
const API = 'https://api.dataforseo.com/v3/serp/google/maps/live/advanced'
const login = () => process.env.DATAFORSEO_LOGIN || ''
const password = () => process.env.DATAFORSEO_PASSWORD || ''
export const isMapsOn = () => Boolean(login() && password())

const STEP_KM = 2
const DEPTH = 20
const NO_RESULTS = 40102

const SPOTS = [
  ['North-west', 1, -1], ['North', 1, 0], ['North-east', 1, 1],
  ['West', 0, -1], ['At your address', 0, 0], ['East', 0, 1],
  ['South-west', -1, -1], ['South', -1, 0], ['South-east', -1, 1],
] as const

interface MapsItem {
  type: string
  title?: string
  address?: string
  place_id?: string
  cid?: string
  latitude?: number
  longitude?: number
}

async function search(keyword: string, where: { location_coordinate: string } | { location_code: number }, depth: number): Promise<MapsItem[]> {
  const res = await fetch(API, {
    method: 'POST',
    cache: 'no-store',
    signal: AbortSignal.timeout(60_000),
    headers: {
      Authorization: `Basic ${Buffer.from(`${login()}:${password()}`).toString('base64')}`,
      'Content-Type': 'application/json',
    },
    // Their docs ask for % and + in the search words to be written this way
    body: JSON.stringify([{ keyword: keyword.replace(/%/g, '%25').replace(/\+/g, '%2B'), language_code: 'en', depth, ...where }]),
  })
  const task = res.ok ? (await res.json()).tasks?.[0] : null
  if (task?.status_code === NO_RESULTS) return []
  if (task?.status_code !== 20000) {
    console.error('Google Maps search failed:', res.status, task?.status_code, task?.status_message)
    throw new PlannerError('We could not read Google Maps just now. Please try again later.', 502)
  }
  const items: MapsItem[] = task.result?.[0]?.items ?? []
  return items.filter((i) => i.type === 'maps_search') // leaves out paid places
}

const idOf = (i: MapsItem) => i.place_id || i.cid || ''

export async function findPlaces(query: string): Promise<Place[]> {
  // The words name the town, so the country searched from hardly matters. 2840 is the United States.
  const items = await search(query, { location_code: 2840 }, DEPTH)
  return items
    .filter((i) => idOf(i) && i.title && typeof i.latitude === 'number' && typeof i.longitude === 'number')
    .slice(0, 5)
    .map((i) => ({ id: idOf(i), name: i.title!, address: i.address || '', lat: i.latitude!, lng: i.longitude! }))
}

export async function checkMaps(place: Place, term: string): Promise<MapsResult> {
  const kmPerDegree = 111.32
  const spots = await Promise.all(
    SPOTS.map(async ([name, north, east]) => {
      const lat = place.lat + (north * STEP_KM) / kmPerDegree
      const lng = place.lng + (east * STEP_KM) / (kmPerDegree * Math.cos((place.lat * Math.PI) / 180))
      const items = await search(term, { location_coordinate: `${lat.toFixed(6)},${lng.toFixed(6)},15z` }, DEPTH)
      const index = items.findIndex((i) => i.place_id === place.id || i.cid === place.id)
      return { name, rank: index < 0 ? null : index + 1 }
    }),
  )
  return { term, place, spots }
}
