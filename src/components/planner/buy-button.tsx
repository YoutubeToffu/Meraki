'use client'

import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { PRICE_LABEL } from '@/lib/planner/price'
import { plannerApi } from './types'

// Goes to Stripe's payment page. Until payments are open, it leads to the contact form instead.
export function BuyButton({ open, onError, label = 'Get all my posts' }: { open: boolean; onError: (message: string) => void; label?: string }) {
  const [busy, setBusy] = useState(false)
  if (!open) {
    return (
      <a href="/contact" className={buttonVariants()}>Ask about the paid plan</a>
    )
  }
  const buy = async () => {
    setBusy(true)
    try {
      const { url } = await plannerApi<{ url: string }>('/api/billing/checkout', { method: 'POST' })
      window.location.href = url
    } catch (err) {
      onError((err as Error).message)
      setBusy(false)
    }
  }
  return (
    <Button onClick={buy} disabled={busy}>
      {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{label} for {PRICE_LABEL} a month
    </Button>
  )
}
