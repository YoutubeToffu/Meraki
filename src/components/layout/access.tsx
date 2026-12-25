'use client'

import { createContext, useContext } from 'react'
import type { ToolId } from '@/lib/navigation'
import type { Access, ProductId } from '@/lib/products'

export interface Workspace extends Access {
  /** The lines on the short menu besides the planner, accounts and billing, or null for the full menu */
  menu: ToolId[] | null
  /** Products whose payment page can be opened now */
  checkout: ProductId[]
}

export const AccessContext = createContext<Workspace>({ earlier: true, owned: [], onSale: [], menu: null, checkout: [] })
export const useAccess = () => useContext(AccessContext)
