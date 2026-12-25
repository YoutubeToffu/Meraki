'use client'

import { useState } from 'react'
import { ArrowRight, Globe, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import type { Profile } from './types'
import { sendJson } from './types'

type Scan = Pick<Profile, 'name' | 'description' | 'services' | 'tone' | 'website' | 'logoId'> & {
  industry: string
  area: string
  audience: string
  colours: string[]
}

export function WebsiteStep({ onDone, goal = 'plan 30 days of social media posts for you' }: { onDone: (found: Partial<Profile>) => void; goal?: string }) {
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const read = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const { colours, ...found } = await sendJson<Scan>('/api/planner/scan', 'POST', { url })
      onDone({
        ...found,
        ...(colours[0] ? { primaryColor: colours[0] } : {}),
        ...(colours[1] ? { accentColor: colours[1] } : {}),
      })
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <Card className="mx-auto max-w-xl">
      <CardContent className="space-y-5 p-6 sm:p-8">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600">
          <Globe className="h-6 w-6 text-white" />
        </div>
        <div>
          <h2 className="text-xl font-semibold text-gray-900">What is your website?</h2>
          <p className="mt-1 text-sm text-gray-600">
            We read it to learn what you do, then {goal}. It takes about a minute.
          </p>
        </div>
        <form onSubmit={read} className="space-y-3">
          <Input
            aria-label="Website address"
            placeholder="www.mybakery.com"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            autoCapitalize="none"
            autoCorrect="off"
            inputMode="url"
            required
            disabled={busy}
          />
          {error && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Reading your website...</> : <>Continue<ArrowRight className="ml-2 h-4 w-4" /></>}
          </Button>
        </form>
        <button type="button" onClick={() => onDone({})} disabled={busy} className="w-full text-center text-sm text-blue-600 hover:underline">
          I don&apos;t have a website
        </button>
      </CardContent>
    </Card>
  )
}
