'use client'

import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { sendJson } from '@/components/planner/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

/** Asks for the address, then sends the customer to their own WordPress to press "Yes, I approve". */
export function ConnectWordPress({ website, articleId, beforeLeave }: { website: string | null; articleId?: string; beforeLeave?: () => Promise<boolean> }) {
  const [address, setAddress] = useState(website || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const connect = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const { url } = await sendJson<{ url: string }>('/api/wordpress/connect', 'POST', { address, articleId })
      if (beforeLeave && !(await beforeLeave())) return setBusy(false)
      window.location.href = url
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={connect} className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Input aria-label="WordPress address" placeholder="www.mybakery.com" value={address} onChange={(e) => setAddress(e.target.value)} autoCapitalize="none" inputMode="url" required disabled={busy} className="min-w-0 flex-1 basis-40" />
        <Button type="submit" variant="outline" disabled={busy}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Connect</Button>
      </div>
      <p className="text-xs text-gray-500">You sign in on your own website and press &quot;Yes, I approve&quot;. We never see your password.</p>
      {error && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    </form>
  )
}
