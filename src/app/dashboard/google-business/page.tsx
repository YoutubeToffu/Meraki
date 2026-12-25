'use client'

import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { ReviewsPanel } from '@/components/google-business/reviews-panel'
import { UpdatesPanel } from '@/components/google-business/updates-panel'
import { Header } from '@/components/layout/header'
import { BuyButton } from '@/components/planner/buy-button'
import { plannerApi, sendJson } from '@/components/planner/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useToast } from '@/components/ui/use-toast'
import type { BusinessStatus, Location } from '@/lib/google-business/api'

const CONNECT_RESULTS: Record<string, string> = {
  denied: 'Google was not connected, because access was not allowed.',
  missing_permission: 'Please leave the box for managing your business ticked on Google’s page, and try again.',
  forbidden: 'Only the account owner or an admin can connect Google.',
  unpaid: 'Google Business Profile is part of Get found on Google.',
  unavailable: 'Connecting Google is not ready yet.',
  failed: 'Google was not connected. Please try again.',
}

const connect = () => { window.location.href = '/api/google-business/connect' }

function ChooseBusiness({ canManage, onChosen }: { canManage: boolean; onChosen: () => Promise<unknown> }) {
  const { toast } = useToast()
  const [busy, setBusy] = useState<string | null>(null)
  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ['google-locations'],
    queryFn: () => plannerApi<Location[]>('/api/google-business/location'),
  })
  const choose = async (id: string) => {
    setBusy(id)
    try {
      await sendJson('/api/google-business/location', 'PUT', { id })
      await onChosen()
    } catch (err) {
      toast({ title: (err as Error).message, variant: 'destructive' })
    } finally {
      setBusy(null)
    }
  }
  return (
    <Card>
      <CardContent className="space-y-4 p-6">
        <h2 className="font-semibold text-gray-900">Which business is this for?</h2>
        {isLoading ? (
          <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
        ) : !data ? (
          <div className="text-sm text-gray-600">
            <p>{(error as Error)?.message || 'Could not load your businesses.'}</p>
            <Button size="sm" variant="outline" className="mt-3" onClick={() => refetch()}>Try again</Button>
          </div>
        ) : data.length === 0 ? (
          <p className="text-sm text-gray-600">
            This Google account does not manage a business yet. Disconnect and use the account that does, or{' '}
            <a href="https://business.google.com/create" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline">add your business to Google</a> first.
          </p>
        ) : (
          <ul className="divide-y rounded-md border">
            {data.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-3 p-3 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-gray-900">{l.title}</span>
                  <span className="block text-gray-600">{l.address}</span>
                </span>
                <Button size="sm" disabled={!canManage || busy !== null} onClick={() => choose(l.id)} aria-label={`Use ${l.title}`}>
                  {busy === l.id && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Use this
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

export default function GoogleBusinessPage() {
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const [view, setView] = useState<'reviews' | 'updates'>('reviews')
  const [choosing, setChoosing] = useState(false)
  const [connectProblem, setConnectProblem] = useState<string | null>(null)
  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ['google-business'],
    queryFn: () => plannerApi<BusinessStatus>('/api/google-business'),
  })

  useEffect(() => {
    const result = new URLSearchParams(window.location.search).get('google')
    if (!result) return
    if (result === 'connected') toast({ title: 'Google is connected' })
    else setConnectProblem(CONNECT_RESULTS[result] ?? CONNECT_RESULTS.failed)
    window.history.replaceState(null, '', window.location.pathname)
  }, [toast])

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['google-business'] })
  const disconnect = async () => {
    if (!confirm('Disconnect Google? Your reviews and updates stay on Google.')) return
    try {
      await plannerApi('/api/google-business', { method: 'DELETE' })
      setChoosing(false)
      queryClient.removeQueries({ queryKey: ['google-locations'] })
      await refresh()
      toast({ title: 'Google is disconnected' })
    } catch (err) {
      toast({ title: (err as Error).message, variant: 'destructive' })
    }
  }

  const connected = (status: BusinessStatus) => (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-gray-600">
        <p className="min-w-0 break-words">
          {status.location && <strong className="font-semibold text-gray-900">{status.location.title}</strong>} {status.email}
        </p>
        {status.canManage && (
          <div className="flex gap-1">
            {status.location && <Button size="sm" variant="ghost" onClick={() => setChoosing(!choosing)}>{choosing ? 'Go back' : 'Change business'}</Button>}
            <Button size="sm" variant="ghost" onClick={disconnect}>Disconnect</Button>
          </div>
        )}
      </div>
      {status.problem && !choosing ? (
        <Card>
          <CardContent className="space-y-4 p-6 text-sm text-gray-700">
            <p role="alert">{status.problem}</p>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => refetch()}>Try again</Button>
              {status.canManage && <Button size="sm" variant="outline" onClick={() => setChoosing(true)}>Choose another business</Button>}
            </div>
          </CardContent>
        </Card>
      ) : choosing || !status.location ? (
        <ChooseBusiness canManage={status.canManage} onChosen={async () => { await refresh(); setChoosing(false) }} />
      ) : (
        <>
          <div className="inline-flex rounded-md border bg-white p-1" role="group" aria-label="Show">
            {(['reviews', 'updates'] as const).map((v) => (
              <button
                key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}
                className={`rounded px-4 py-1.5 text-sm font-medium ${view === v ? 'bg-blue-600 text-white' : 'text-gray-600 hover:text-gray-900'}`}
              >
                {v === 'reviews' ? 'Reviews' : 'Updates'}
              </button>
            ))}
          </div>
          {/* Both stay on the page, so a reply or update being written is not lost */}
          <div hidden={view !== 'reviews'}><ReviewsPanel key={status.location.id} locationId={status.location.id} reviewLink={status.location.reviewLink} canWrite={status.canWrite && status.paid} /></div>
          <div hidden={view !== 'updates'}><UpdatesPanel key={status.location.id} locationId={status.location.id} website={status.location.website} canWrite={status.canWrite && status.paid} /></div>
        </>
      )}
    </div>
  )

  const body = () => {
    if (isLoading) return <Loader2 className="mx-auto mt-12 h-8 w-8 animate-spin text-gray-400" />
    if (!data) {
      return (
        <div className="py-12 text-center text-sm text-gray-600">
          <p>{(error as Error)?.message || 'Could not load this page.'}</p>
          <Button variant="outline" className="mt-4" onClick={() => refetch()}>Try again</Button>
        </div>
      )
    }
    if (data.connected) return connected(data)
    return (
      <Card>
        <CardContent className="space-y-4 p-6">
          <div>
            <h2 className="font-semibold text-gray-900">{data.expired ? 'Your Google connection has ended' : 'Look after your Google profile here'}</h2>
            <p className="mt-1 text-sm text-gray-600">
              Answer your reviews with replies written for you, and post updates people see when they find you on Google. Nothing goes out until you approve it.
            </p>
          </div>
          {connectProblem && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">{connectProblem}</p>}
          {!data.available ? (
            <p className="text-sm text-gray-600">Connecting Google is not ready yet.</p>
          ) : !data.paid ? (
            <>
              <p className="text-sm text-gray-600">This is part of Get found on Google.</p>
              <BuyButton product="search" open={data.checkoutOpen} onError={(title) => toast({ title, variant: 'destructive' })} />
            </>
          ) : data.canManage ? (
            <Button onClick={connect}>{data.expired ? 'Connect Google again' : 'Connect Google'}</Button>
          ) : (
            <p className="text-sm text-gray-600">Ask the account owner or an admin to connect Google.</p>
          )}
          {data.expired && data.canManage && <Button variant="ghost" onClick={disconnect}>Stop using it</Button>}
          <p className="text-xs text-gray-500">
            You sign in on Google itself, and we never see your password.{' '}
            <a href="/privacy#google-business" target="_blank" className="underline underline-offset-2 hover:text-gray-700">How we handle your Google data</a>
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <>
      <Header title="Google profile" description="Your reviews and updates on Google" />
      <div className="mx-auto max-w-3xl p-4 sm:p-6">{body()}</div>
    </>
  )
}
