'use client'

import { useEffect, useState } from 'react'
import { getProviders, signIn } from 'next-auth/react'
import { Button } from '@/components/ui/button'

// Shows only when Google sign-in is switched on for this site.
export function GoogleButton({ callbackUrl }: { callbackUrl: () => string }) {
  const [on, setOn] = useState(false)
  useEffect(() => {
    getProviders().then((p) => setOn(!!p?.google)).catch(() => {})
  }, [])
  if (!on) return null
  return (
    <div className="space-y-4">
      <Button type="button" variant="outline" className="w-full" onClick={() => signIn('google', { callbackUrl: callbackUrl() })}>
        Continue with Google
      </Button>
      <p className="text-center text-xs text-gray-500">or use your email</p>
    </div>
  )
}
