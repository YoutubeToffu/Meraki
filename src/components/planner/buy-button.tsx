'use client'

import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useAccess } from '@/components/layout/access'
import { Button, buttonVariants } from '@/components/ui/button'
import { priceLabel, type ProductId } from '@/lib/products'
import { sendJson } from './types'

interface BuyButtonProps {
  product: ProductId
  open: boolean
  onError: (message: string) => void
  label?: string
}

// Goes to Stripe's payment page. A product that is not on sale yet says so, and while payments
// are closed the button leads to the contact form instead.
export function BuyButton({ product, open, onError, label = 'Buy' }: BuyButtonProps) {
  const { onSale } = useAccess()
  const [busy, setBusy] = useState(false)
  if (!onSale.includes(product)) return <span className="text-sm font-medium text-gray-500">Coming soon</span>
  if (!open) {
    return (
      <a href="/contact" className={buttonVariants()}>Ask about this plan</a>
    )
  }
  const buy = async () => {
    setBusy(true)
    try {
      const { url } = await sendJson<{ url: string }>('/api/billing/checkout', 'POST', { product })
      window.location.href = url
    } catch (err) {
      onError((err as Error).message)
      setBusy(false)
    }
  }
  return (
    <Button onClick={buy} disabled={busy}>
      {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{label} for {priceLabel(product)} a month
    </Button>
  )
}
