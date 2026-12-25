'use client'

import { useState } from 'react'
import { Loader2, MapPin } from 'lucide-react'
import { sendJson } from '@/components/planner/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { longDate, Working } from '@/components/visibility/shared'
import type { MapsResult, Place, VisibilityData } from '@/lib/visibility/types'

const topThree = (r: MapsResult) => r.spots.filter((s) => s.rank !== null && s.rank <= 3).length

const styleOf = (rank: number | null) =>
  rank === null ? 'bg-red-100 text-red-900' : rank <= 3 ? 'bg-green-100 text-green-900' : 'bg-amber-100 text-amber-900'

export function MapsSection({ data, running, onRun, onError }: {
  data: VisibilityData
  running: boolean
  onRun: (placeId: string, term: string) => void
  onError: (err: unknown) => void
}) {
  const { latest, previous, nextAt } = data.maps
  const [place, setPlace] = useState<Place | null>(null)
  const [found, setFound] = useState<Place[] | null>(null)
  const [searching, setSearching] = useState(false)
  const [query, setQuery] = useState([data.profile?.name, data.profile?.area].filter(Boolean).join(', '))
  const [term, setTerm] = useState(latest?.result.term ?? data.profile?.industry ?? '')
  const chosen = place ?? latest?.result.place ?? null

  const search = async () => {
    setSearching(true)
    try {
      setFound(await sendJson<Place[]>('/api/visibility/place', 'POST', { query }))
    } catch (err) {
      onError(err)
    } finally {
      setSearching(false)
    }
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">Google Maps</h2>
        <p className="text-sm text-gray-600">Your place in the results changes with where people are when they search.</p>
      </div>

      {data.canRun && !nextAt && (
        <Card>
          <CardContent className="space-y-4 p-5">
            {running ? <Working>Searching Google Maps from 9 spots around you. This takes about a minute.</Working> : !chosen ? (
              <>
                <form className="flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={(e) => { e.preventDefault(); search() }}>
                  <label className="flex-1 space-y-1 text-sm font-medium text-gray-700">
                    Your business name and town
                    <Input value={query} onChange={(e) => setQuery(e.target.value)} />
                  </label>
                  <Button type="submit" disabled={searching || query.trim().length < 3}>
                    {searching && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Find my business
                  </Button>
                </form>
                {found?.length === 0 && <p className="text-sm text-gray-600">We found no business with that name on Google Maps. Check the spelling, or add your street.</p>}
                {found && found.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-gray-700">Which one is yours?</p>
                    {found.map((p) => (
                      <button key={p.id} type="button" onClick={() => setPlace(p)} className="block w-full rounded-lg border p-3 text-left text-sm hover:border-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">
                        <span className="block font-medium text-gray-900">{p.name}</span>
                        <span className="block text-gray-600">{p.address}</span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <form className="flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={(e) => { e.preventDefault(); onRun(chosen.id, term) }}>
                <label className="flex-1 space-y-1 text-sm font-medium text-gray-700">
                  What do customers search for?
                  <Input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="bakery" />
                  <span className="block font-normal text-gray-500">Checking {chosen.name}, {chosen.address}</span>
                </label>
                <Button type="submit" disabled={term.trim().length < 2}><MapPin className="mr-2 h-4 w-4" />Check Google Maps</Button>
              </form>
            )}
          </CardContent>
        </Card>
      )}

      {latest && (
        <Card>
          <CardContent className="space-y-4 p-5">
            <div>
              <p className="font-semibold text-gray-900">In the top 3 from {topThree(latest.result)} of {latest.result.spots.length} spots</p>
              <p className="text-sm text-gray-600">
                For &quot;{latest.result.term}&quot;, checked on {longDate(latest.createdAt)}.
                {previous && ` The time before, it was ${topThree(previous.result)}.`}
                {nextAt && !(data.weekly && data.paid) && ` You can check again on ${longDate(nextAt)}.`}
              </p>
            </div>
            <ul className="grid grid-cols-3 gap-2">
              {latest.result.spots.map((s) => (
                <li key={s.name} className={`rounded-lg p-3 text-center ${styleOf(s.rank)}`}>
                  <span className="block text-lg font-semibold">{s.rank === null ? 'Not found' : `No. ${s.rank}`}</span>
                  <span className="block text-xs">{s.name}</span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-gray-500">The spots are about 2 km apart. &quot;Not found&quot; means you were not in the first 20 results.</p>
          </CardContent>
        </Card>
      )}
    </section>
  )
}
