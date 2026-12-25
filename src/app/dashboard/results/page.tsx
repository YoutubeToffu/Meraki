'use client'

import { useQuery } from '@tanstack/react-query'
import { ExternalLink, Loader2 } from 'lucide-react'
import { Header } from '@/components/layout/header'
import { plannerApi } from '@/components/planner/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { PLATFORM_SPECS } from '@/lib/social/platforms'

interface Results {
  published: number
  failed: number
  planned: number
  networks: { platform: string; count: number }[]
  recent: { id: string; at: string | null; url: string | null; platform: string; title: string }[]
}

const nameOf = (platform: string) => PLATFORM_SPECS[platform as keyof typeof PLATFORM_SPECS]?.label ?? platform

export default function ResultsPage() {
  const { data, error, isLoading, refetch } = useQuery({ queryKey: ['planner-results'], queryFn: () => plannerApi<Results>('/api/planner/results') })

  const body = () => {
    if (isLoading) return <Loader2 className="mx-auto mt-12 h-8 w-8 animate-spin text-gray-400" />
    if (!data) {
      return (
        <div className="py-12 text-center text-sm text-gray-600">
          <p>{(error as Error)?.message || 'Could not load your results.'}</p>
          <Button variant="outline" className="mt-4" onClick={() => refetch()}>Try again</Button>
        </div>
      )
    }
    const numbers = [
      { label: 'Went out in the last 30 days', value: data.published },
      { label: 'Approved and waiting', value: data.planned },
      { label: 'Failed in the last 30 days', value: data.failed },
    ]
    return (
      <div className="space-y-6">
        <dl className="grid gap-4 sm:grid-cols-3">
          {numbers.map((n) => (
            <Card key={n.label}>
              <CardContent className="flex flex-col-reverse p-5">
                <dt className="text-sm text-gray-600">{n.label}</dt>
                <dd className="text-3xl font-bold tabular-nums text-gray-900">{n.value}</dd>
              </CardContent>
            </Card>
          ))}
        </dl>
        <Card>
          <CardContent className="p-5">
            <h2 className="font-semibold text-gray-900">Latest posts</h2>
            {data.recent.length === 0 ? (
              <p className="mt-2 text-sm text-gray-600">Nothing has gone out yet. Your posts appear here once they do.</p>
            ) : (
              <>
                {data.networks.length > 0 && <p className="mt-1 text-sm text-gray-600">Last 30 days: {data.networks.map((n) => `${n.count} on ${nameOf(n.platform)}`).join(', ')}</p>}
                <ul className="mt-3 divide-y">
                  {data.recent.map((p) => (
                    <li key={p.id} className="flex items-center gap-4 py-3 text-sm">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-gray-900">{p.title}</span>
                        <span className="text-gray-600">{nameOf(p.platform)}{p.at && `, ${new Date(p.at).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}`}</span>
                      </span>
                      {p.url && (
                        <a href={p.url} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1 font-medium text-blue-600 hover:underline">
                          View<ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <>
      <Header title="Results" description="What has gone out and what is next" />
      <div className="mx-auto max-w-4xl p-4 sm:p-6">{body()}</div>
    </>
  )
}
