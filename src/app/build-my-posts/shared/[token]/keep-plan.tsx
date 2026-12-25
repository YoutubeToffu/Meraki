'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { sendJson } from '@/components/planner/types'
import { Button } from '@/components/ui/button'
import { BUILD_POSTS } from '@/lib/planner/website-handover'
import { visitSource } from '@/lib/visit-source'

export function KeepPlan({ token, name }: { token: string; name: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const keep = async () => {
    setBusy(true)
    setError('')
    try {
      await sendJson('/api/start/shared', 'POST', { token, source: visitSource('shared-plan') })
      router.push(BUILD_POSTS)
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <>
      <div className="space-y-4 rounded-2xl border border-blue-200 bg-blue-50 p-5">
        <div>
          <h2 className="text-xl">Is {name} your business?</h2>
          <p className="mt-1 text-sm text-gray-600">Keep these posts and change any word. Free, no card needed.</p>
        </div>
        {error && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <Button className="w-full" onClick={keep} disabled={busy}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Keep this plan</Button>
      </div>
      <p className="text-center text-sm text-gray-500">
        Not your business? <Link href={BUILD_POSTS} className="underline underline-offset-4">Build posts for yours</Link>
      </p>
    </>
  )
}
