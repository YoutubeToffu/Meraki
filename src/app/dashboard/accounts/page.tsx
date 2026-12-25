'use client'

import Link from 'next/link'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { Header } from '@/components/layout/header'
import { BuyButton } from '@/components/planner/buy-button'
import { ConnectPanel } from '@/components/planner/connect-panel'
import { plannerApi, sendJson, type PlannerData } from '@/components/planner/types'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useToast } from '@/components/ui/use-toast'

export default function AccountsPage() {
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ['planner'],
    queryFn: () => plannerApi<PlannerData>('/api/planner/plan'),
  })
  const failed = (title: string) => toast({ title, variant: 'destructive' })

  const choose = async (accountIds: string[]) => {
    try {
      await sendJson('/api/planner/profile', 'PATCH', { accountIds })
      await queryClient.invalidateQueries({ queryKey: ['planner'] })
    } catch (err) {
      failed((err as Error).message)
    }
  }

  const body = () => {
    if (isLoading) return <Loader2 className="mx-auto mt-12 h-8 w-8 animate-spin text-gray-400" />
    if (!data) {
      return (
        <div className="py-12 text-center text-sm text-gray-600">
          <p>{(error as Error)?.message || 'Could not load your accounts.'}</p>
          <Button variant="outline" className="mt-4" onClick={() => refetch()}>Try again</Button>
        </div>
      )
    }
    if (!data.profile) {
      return (
        <Card>
          <CardContent className="space-y-4 p-6 text-sm text-gray-600">
            <p>Plan your posts first. Then you can choose where they go.</p>
            <Link href="/dashboard/planner" className={buttonVariants()}>Go to the planner</Link>
          </CardContent>
        </Card>
      )
    }
    if (!data.paid) {
      return (
        <Card>
          <CardContent className="space-y-4 p-6">
            <div>
              <h2 className="font-semibold text-gray-900">Connecting accounts is part of the paid plan</h2>
              <p className="mt-1 text-sm text-gray-600">You sign in on the network itself, and we never see your password.</p>
            </div>
            <BuyButton product="social" open={data.checkoutOpen} onError={failed} label="Get all my posts" />
          </CardContent>
        </Card>
      )
    }
    return <ConnectPanel data={data} onChoose={choose} />
  }

  return (
    <>
      <Header title="Accounts" description="Where your posts go" />
      <div className="mx-auto max-w-2xl p-4 sm:p-6">{body()}</div>
    </>
  )
}
