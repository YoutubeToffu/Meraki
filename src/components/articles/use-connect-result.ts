'use client'

import { useEffect } from 'react'
import { useToast } from '@/components/ui/use-toast'
import { siteName } from './types'

/** Shows how connecting WordPress went: ?connected=site or ?connectError=... */
export function useConnectResult() {
  const { toast } = useToast()
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const connected = params.get('connected')
    const error = params.get('connectError')
    if (connected) toast({ title: `${siteName(connected)} is connected` })
    if (error) toast({ title: error, variant: 'destructive' })
    if (connected || error) window.history.replaceState(null, '', window.location.pathname)
  }, [toast])
}
