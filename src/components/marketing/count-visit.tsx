'use client'

import { useEffect } from 'react'
import { countVisit } from '@/lib/visit-source'

/** Counts the visit and where it came from. `source` names pages people reach only one way, such as a shared plan. */
export function CountVisit({ source }: { source?: string }) {
  useEffect(() => countVisit(source), [source])
  return null
}
