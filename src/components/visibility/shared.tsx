'use client'

import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { plannerApi, sendJson } from '@/components/planner/types'
import { Button } from '@/components/ui/button'
import { useToast } from '@/components/ui/use-toast'
import type { VisibilityData } from '@/lib/visibility/types'

export const longDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })

type Kind = 'website' | 'ai' | 'maps'

export function useVisibility() {
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const [busy, setBusy] = useState<Kind | null>(null)
  const query = useQuery({
    queryKey: ['visibility'],
    queryFn: () => plannerApi<VisibilityData>('/api/visibility'),
    // Another tab, or a reload, may have started a check
    refetchInterval: (q) => (q.state.data && [q.state.data.website, q.state.data.ai, q.state.data.maps].some((k) => k.running) ? 4000 : false),
  })
  const failed = (err: unknown) => toast({ title: (err as Error).message, variant: 'destructive' })

  const run = async (kind: Kind, body: Record<string, unknown> = {}) => {
    setBusy(kind)
    try {
      await sendJson('/api/visibility', 'POST', { kind: kind.toUpperCase(), ...body })
    } catch (err) {
      failed(err)
    } finally {
      await queryClient.invalidateQueries({ queryKey: ['visibility'] })
      setBusy(null)
    }
  }
  return { query, run, failed, isRunning: (kind: Kind) => busy === kind || !!query.data?.[kind].running }
}

export function LoadingOrError({ query }: { query: ReturnType<typeof useVisibility>['query'] }) {
  if (query.isLoading) return <Loader2 className="mx-auto mt-12 h-8 w-8 animate-spin text-gray-400" />
  return (
    <div className="py-12 text-center text-sm text-gray-600">
      <p>{(query.error as Error)?.message || 'Could not load your checks.'}</p>
      <Button variant="outline" className="mt-4" onClick={() => query.refetch()}>Try again</Button>
    </div>
  )
}

export function Working({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-sm text-gray-600" role="status">
      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-blue-600" />{children}
    </p>
  )
}
