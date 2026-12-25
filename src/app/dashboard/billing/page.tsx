'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { Check, Loader2 } from 'lucide-react'
import { Header } from '@/components/layout/header'
import { BuyButton } from '@/components/planner/buy-button'
import { plannerApi, sendJson } from '@/components/planner/types'
import { useAccess } from '@/components/layout/access'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useToast } from '@/components/ui/use-toast'
import { priceLabel, PRODUCT_IDS, PRODUCTS, type ProductId } from '@/lib/products'

interface Subscription { running: boolean; pastDue: boolean; endsAt: string | null; cancelled: boolean }
interface Billing {
  canManage: boolean
  owned: ProductId[]
  subscriptions: Partial<Record<ProductId, Subscription>>
  simpleMenu: boolean
  hadFullMenu: boolean
}

const longDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })

export default function BillingPage() {
  const { toast } = useToast()
  const { checkout } = useAccess()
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

  const status = (s?: Subscription) => {
    if (s?.pastDue) return 'Your last payment did not go through. Please check your card.'
    if (s?.running && s.endsAt) return s.cancelled ? `Cancelled. It stays on until ${longDate(s.endsAt)}.` : `Renews on ${longDate(s.endsAt)}.`
    return 'This is on.'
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
        {!data.owned.includes('social') && (
          <Card>
            <CardContent className="space-y-5 p-6">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  {PRODUCTS.social.name} <span className="font-normal text-gray-600">{priceLabel('social')} a month</span>
                </h2>
                <p className="mt-1 text-sm text-gray-600">You have the free plan: 30 days of topics, with the first 3 posts written.</p>
              </div>
              <ul className="space-y-2 text-sm text-gray-700">
                {PRODUCTS.social.included.map((line) => <li key={line} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />{line}</li>)}
              </ul>
              {data.canManage
                ? <BuyButton product="social" open={checkout.includes('social')} onError={failed} label="Get all my posts" />
                : <p className="text-sm text-gray-500">Only owners and admins can buy this.</p>}
            </CardContent>
          </Card>
        )}
        {data.owned.length > 0 && (
          <Card>
            <CardContent className="space-y-5 p-6">
              <h2 className="text-lg font-semibold text-gray-900">What you have</h2>
              <ul className="divide-y">
                {PRODUCT_IDS.filter((id) => data.owned.includes(id)).map((id) => (
                  <li key={id} className="py-3 first:pt-0 last:pb-0">
                    <p className="font-medium text-gray-900">{PRODUCTS[id].name}</p>
                    <p className="text-sm text-gray-600">{status(data.subscriptions[id])}</p>
                  </li>
                ))}
              </ul>
              {!data.canManage ? <p className="text-sm text-gray-500">Only owners and admins can make changes.</p>
                : Object.values(data.subscriptions).some((s) => s.running) && (
                  <Button variant="outline" onClick={manage} disabled={busy}>Change card, see invoices or cancel</Button>
                )}
            </CardContent>
          </Card>
        )}
        {data.canManage && data.owned.length < PRODUCT_IDS.length && (
          <Link href="/dashboard/tools" className={buttonVariants({ variant: 'outline' })}>See more tools</Link>
        )}
        {data.canManage && data.hadFullMenu && (
          <Card>
            <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
              <div className="flex-1">
                <h2 className="font-semibold text-gray-900">{data.simpleMenu ? 'Miss the full menu?' : 'Want a shorter menu?'}</h2>
                <p className="text-sm text-gray-600">
                  {data.simpleMenu ? 'Go back to the menu you had before, with every tool.' : 'Show only social media and the pages you choose. Nothing is deleted.'}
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
      <Header title="Billing" description="What you have and your payments" />
      <div className="mx-auto max-w-2xl p-4 sm:p-6">{body()}</div>
    </>
  )
}
