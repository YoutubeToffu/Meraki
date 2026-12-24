'use client'

import { createContext, useContext } from 'react'

// True for workspaces that came only for social media and see just those pages.
export const SimpleMenuContext = createContext(false)
export const useSimpleMenu = () => useContext(SimpleMenuContext)
