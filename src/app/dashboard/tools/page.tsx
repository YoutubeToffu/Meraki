'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { CalendarDays, Check, Globe, Loader2, Users } from 'lucide-react'
import { useAccess } from '@/components/layout/access'
import { Header } from '@/components/layout/header'
import { BuyButton } from '@/components/planner/buy-button'
import { sendJson } from '@/components/planner/types'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useToast } from '@/components/ui/use-toast'
import { TOOLS } from '@/lib/navigation'
import { priceLabel, PRODUCT_IDS, PRODUCTS, type ProductId } from '@/lib/products'

const ICONS = { social: CalendarDays, search: Globe, crm: Users }

export default function ToolsPage() {
  const { earlier, owned, onSale, menu, checkout } = useAccess()
  const router = useRouter()
  const { toast } = useToast()
  const { data: session, status } = useSession()
  const [busy, setBusy] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const canChange = ['OWNER', 'ADMIN'].includes((session?.user as { role?: string } | undefined)?.role || '')
  const failed = (title: string) => toast({ title, variant: 'destructive' })

  // Back from Stripe: switch the product on
  useEffect(() => {
    const paid = new URLSearchParams(window.location.search).get('checkout')
    if (!paid) return
    window.history.replaceState(null, '', window.location.pathname)
    setFinishing(true)
    sendJson<{ product: ProductId }>('/api/billing/checkout', 'PUT', { session: paid })
      .then(({ product }) => {
        toast({ title: `${PRODUCTS[product].name} is ready to use` })
        router.refresh() // what you may open is decided on the server
      })
      .catch((err: Error) => toast({ title: err.message, variant: 'destructive' }))
      .finally(() => setFinishing(false))
  }, [router, toast])

  const showInMenu = async (product: ProductId, on: boolean) => {
    setBusy(true)
    try {
      await sendJson('/api/menu', 'PATCH', { product, on })
      router.refresh() // the menu is chosen on the server
    } catch (err) {
      failed((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const card = (id: ProductId) => {
    const product = PRODUCTS[id]
    const Icon = ICONS[id]
    const has = owned.includes(id)
    const forSale = onSale.includes(id)
    // Accounts made before products were sold one by one can already open these pages
    const chooses = earlier && menu !== null && !has && id !== 'social' && canChange
    const shown = menu?.some((line) => TOOLS.find((t) => t.id === line)?.product === id)
    return (
      <Card key={id}>
        <CardContent className="flex h-full flex-col gap-4 p-6">
          <div className="flex items-center justify-between">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600">
              <Icon className="h-5 w-5 text-white" />
            </div>
            {has && <span className="flex items-center gap-1 text-xs font-medium text-green-700"><Check className="h-4 w-4" />You have this</span>}
          </div>
          <div>
            <h2 className="font-semibold text-gray-900">{product.name}</h2>
            <p className="mt-1 text-sm text-gray-600">{product.description}</p>
          </div>
          <ul className="flex-1 space-y-2 text-sm text-gray-700">
            {product.included.map((line) => <li key={line} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />{line}</li>)}
          </ul>
          {!has && <p className="text-gray-900"><span className="text-2xl font-bold">{priceLabel(id)}</span> <span className="text-sm text-gray-600">a month</span></p>}
          <div className="flex flex-wrap items-center gap-3">
            {has ? <Link href={product.href} className={buttonVariants()}>Open</Link>
              : status === 'loading' && forSale ? null
              : !forSale || canChange ? <BuyButton product={id} open={checkout.includes(id)} onError={failed} />
              : <p className="text-sm text-gray-500">Ask an owner or admin to buy this.</p>}
            {id === 'search' && !has && forSale && <Link href={product.href} className={buttonVariants({ variant: 'outline' })}>Try it free</Link>}
          </div>
          {chooses && (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => showInMenu(id, !shown)} aria-label={`${shown ? 'Hide' : 'Show'} ${product.name} in my menu`}>
              {shown ? 'Hide from my menu' : 'Show in my menu'}
            </Button>
          )}
        </CardContent>
      </Card>
    )
  }

  return (
    <>
      <Header title="More tools" description="Buy only what you need, and cancel at any time." />
      <div className="mx-auto max-w-5xl space-y-4 p-4 sm:p-6">
        {finishing && <p role="status" className="flex items-center gap-2 rounded-lg border bg-white p-4 text-sm text-gray-700"><Loader2 className="h-4 w-4 animate-spin" />Switching it on. This takes a few seconds.</p>}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{PRODUCT_IDS.map(card)}</div>
        <p className="text-sm text-gray-600">Each one adds its own line to your menu. <strong className="font-medium text-gray-900">Results</strong> comes free with any of them.</p>
      </div>
    </>
  )
}
