'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Menu, Sparkles, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { AccessContext, type Workspace } from '@/components/layout/access'
import { Locked } from '@/components/layout/locked'
import { areaOf, canOpen } from '@/lib/products'
import { Sidebar } from '@/components/layout/sidebar'

/**
 * Signed-in app frame. On desktop the sidebar is always shown on the left.
 * On phones and small tablets it is hidden behind a menu button and slides in as a drawer.
 */
export function DashboardShell({ workspace, children }: { workspace: Workspace; children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  const router = useRouter()

  // The main dashboard is about leads and email, so the short menu starts at the planner
  const leaving = workspace.menu !== null && pathname === '/dashboard'
  const area = areaOf(pathname ?? '')
  const locked = area && !canOpen(workspace, area) ? area : null
  useEffect(() => {
    if (leaving) router.replace('/dashboard/planner')
  }, [leaving, router])

  // Close the drawer after navigating
  useEffect(() => {
    setOpen(false)
  }, [pathname])

  // Stop the page behind the drawer from scrolling, and close it with Escape
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <AccessContext.Provider value={workspace}>
    <div className="flex h-[100dvh] overflow-hidden">
      {/* Desktop sidebar */}
      <div className="hidden lg:flex lg:shrink-0">
        <Sidebar />
      </div>

      {/* Mobile drawer */}
      <div
        className={cn(
          'fixed inset-0 z-40 bg-black/50 transition-opacity lg:hidden',
          open ? 'opacity-100' : 'pointer-events-none opacity-0'
        )}
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />
      <div
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex transition-transform duration-200 lg:hidden',
          open ? 'translate-x-0' : '-translate-x-full'
        )}
        role="dialog"
        aria-modal="true"
        aria-label="Main menu"
      >
        <Sidebar />
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="absolute right-2 top-4 rounded-md p-2 text-gray-400 hover:bg-gray-800 hover:text-white"
          aria-label="Close menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <div className="flex h-14 shrink-0 items-center gap-3 bg-gray-900 px-4 lg:hidden">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="-ml-2 rounded-md p-2 text-gray-300 hover:bg-gray-800 hover:text-white"
            aria-label="Open menu"
          >
            <Menu className="h-6 w-6" />
          </button>
          <Link href="/dashboard" className="flex items-center space-x-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600">
              <Sparkles className="h-4 w-4 text-white" />
            </div>
            <span className="text-lg font-bold text-white">GrowZen AI</span>
          </Link>
        </div>

        <main className="min-w-0 flex-1 overflow-auto bg-gray-50">{leaving ? null : locked ? <Locked area={locked} /> : children}</main>
      </div>
    </div>
    </AccessContext.Provider>
  )
}
