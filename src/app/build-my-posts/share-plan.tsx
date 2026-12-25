'use client'

import { useState } from 'react'
import { Check, Share2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

/** Opens the phone's share menu, or copies the link on a computer. */
export function SharePlan({ path, name, showLink = false }: { path: string; name: string; showLink?: boolean }) {
  const [copied, setCopied] = useState(false)
  const [open, setOpen] = useState(showLink)
  const link = `${window.location.origin}${path}`

  const share = async () => {
    try {
      if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ title: `Social media posts for ${name}`, url: link })
        return
      }
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 3000)
    } catch (err) {
      // Closing the share menu is not a problem. Otherwise show the link, so it can be copied by hand
      if ((err as Error).name !== 'AbortError') setOpen(true)
    }
  }

  return (
    <div className="space-y-2">
      <Button type="button" variant={showLink ? 'default' : 'outline'} className="w-full" onClick={share}>
        {copied ? <Check className="mr-2 h-4 w-4" /> : <Share2 className="mr-2 h-4 w-4" />}
        <span aria-live="polite">{copied ? 'Link copied' : 'Share this plan'}</span>
      </Button>
      {open && <Input readOnly aria-label="Link to this plan" value={link} onFocus={(e) => e.target.select()} />}
    </div>
  )
}
