'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { findTabGroup, matchesPath, toolItems } from '@/lib/navigation'
import { useAccess } from '@/components/layout/access'

/** Tabs for pages that share one menu item (e.g. Sequences / Campaigns / Autopilot). */
export function SectionTabs() {
  const pathname = usePathname() || ''
  const workspace = useAccess()
  const group = workspace.menu ? findTabGroup(pathname, toolItems(workspace)) : findTabGroup(pathname)
  if (!group?.tabs || group.tabs.length < 2) return null

  return (
    <nav className="flex gap-1 overflow-x-auto whitespace-nowrap px-4 sm:px-6 -mb-px" aria-label={`${group.name} sections`}>
      {group.tabs.map((tab) => {
        const active = matchesPath(pathname, tab.href)
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              'border-b-2 px-3 py-2 text-sm transition-colors',
              active
                ? 'border-blue-600 font-medium text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-900'
            )}
          >
            {tab.name}
          </Link>
        )
      })}
    </nav>
  )
}
