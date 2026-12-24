'use client'

import { createContext, useContext } from 'react'

// The tools a workspace added to its short menu, or null when it uses the full menu.
export const SimpleMenuContext = createContext<string[] | null>(null)
export const useSimpleMenu = () => useContext(SimpleMenuContext)
