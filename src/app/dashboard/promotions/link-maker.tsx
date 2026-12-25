'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useToast } from '@/components/ui/use-toast'

/** Makes a link with a name in it, so a flyer or post can be told apart in the table. */
export function LinkMaker() {
  const { toast } = useToast()
  const [name, setName] = useState('')
  const ref = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-$/, '')
  const link = ref ? `https://growzenai.com/build-my-posts?ref=${ref}` : ''

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      toast({ title: 'Link copied' })
    } catch {
      toast({ title: 'Could not copy. Press and hold the link to copy it.', variant: 'destructive' })
    }
  }

  return (
    <Card>
      <CardContent className="space-y-3 p-6">
        <h2 className="font-semibold text-gray-900">Make a link for a promotion</h2>
        <p className="text-sm text-gray-600">Use a different link for each flyer, post or email, and each one gets its own line above.</p>
        <Input aria-label="Name of the promotion" placeholder="January flyer" value={name} onChange={(e) => setName(e.target.value)} />
        {link && (
          <div className="flex flex-wrap items-center gap-3">
            <code className="break-all rounded bg-gray-100 px-2 py-1 text-sm">{link}</code>
            <Button size="sm" variant="outline" onClick={copy}>Copy</Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
