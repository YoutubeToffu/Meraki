'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Check, Loader2 } from 'lucide-react'
import { Header } from '@/components/layout/header'
import { BuyButton } from '@/components/planner/buy-button'
import { plannerApi, sendJson } from '@/components/planner/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useToast } from '@/components/ui/use-toast'
import { PRICE_LABEL } from '@/lib/planner/price'

interface Billing {
  canManage: boolean
  paid: boolean
  checkoutOpen: boolean
  simpleMenu: boolean
  hadFullMenu: boolean
  subscription: { running: boolean; pastDue: boolean; endsAt: string | null; cancelled: boolean } | null
}

const INCLUDED = ['A new 30-day plan each month', 'Every post written, with its picture', 'Connect Facebook, Instagram and more', 'Change or approve every post before it goes out']

const longDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })

export default function BillingPage() {
  const { toast } = useToast()
  const [busy, setBusy] = useState(false)
  const { data, error, isLoading, refetch } = useQuery({ queryKey: ['billing'], queryFn: () => plannerApi<Billing>('/api/billing'), staleTime: 0 })
  const failed = (title: string) => toast({ title, variant: 'destructive' })

  const manage = async () => {
    setBusy(true)
    try {
      window.location.href = (await plannerApi<{ url: string }>('/api/billing/portal', { method: 'POST' })).url
    } catch (err) {
      failed((err as Error).message)
      setBusy(false)
    }
  }

  const setMenu = async (simpleMenu: boolean) => {
    setBusy(true)
    try {
      await sendJson('/api/menu', 'PATCH', { simpleMenu })
      window.location.reload() // the menu is chosen on the server
    } catch (err) {
      failed((err as Error).message)
      setBusy(false)
    }
  }

  const status = (b: Billing) => {
    const s = b.subscription
    if (s?.pastDue) return 'Your last payment did not go through. Please check your card.'
    if (s?.running && s.endsAt) return s.cancelled ? `Cancelled. It stays on until ${longDate(s.endsAt)}.` : `Renews on ${longDate(s.endsAt)}.`
    if (b.paid) return 'Your plan is on.'
    return 'You are on the free plan: 30 days of topics, with the first 3 posts written.'
  }

  const body = () => {
    if (isLoading) return <Loader2 className="mx-auto mt-12 h-8 w-8 animate-spin text-gray-400" />
    if (!data) {
      return (
        <div className="py-12 text-center text-sm text-gray-600">
          <p>{(error as Error)?.message || 'Could not load your billing.'}</p>
          <Button variant="outline" className="mt-4" onClick={() => refetch()}>Try again</Button>
        </div>
      )
    }
    return (
      <div className="space-y-6">
        <Card>
          <CardContent className="space-y-5 p-6">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                Social Planner {!data.paid && <span className="font-normal text-gray-600">{PRICE_LABEL} a month</span>}
              </h2>
              <p className="mt-1 text-sm text-gray-600">{status(data)}</p>
            </div>
            <ul className="space-y-2 text-sm text-gray-700">
              {INCLUDED.map((line) => <li key={line} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />{line}</li>)}
            </ul>
            {!data.canManage ? <p className="text-sm text-gray-500">Only owners and admins can change the plan.</p>
              : data.subscription?.running ? (
                <Button variant="outline" onClick={manage} disabled={busy}>Change card, see invoices or cancel</Button>
              ) : !data.paid ? <BuyButton open={data.checkoutOpen} onError={failed} /> : null}
          </CardContent>
        </Card>
        {data.canManage && data.hadFullMenu && (
          <Card>
            <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
              <div className="flex-1">
                <h2 className="font-semibold text-gray-900">{data.simpleMenu ? 'Miss the full menu?' : 'Want a shorter menu?'}</h2>
                <p className="text-sm text-gray-600">
                  {data.simpleMenu ? 'Go back to the menu you had before, with every tool.' : 'Show only social media, then add the tools you need one at a time. Nothing is deleted.'}
                </p>
              </div>
              <Button variant="outline" disabled={busy} onClick={() => setMenu(!data.simpleMenu)}>
                {data.simpleMenu ? 'Show the full menu' : 'Show only social media'}
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    )
  }

  return (
    <>
      <Header title="Billing" description="Your plan and payments" />
      <div className="mx-auto max-w-2xl p-4 sm:p-6">{body()}</div>
    </>
  )
}
