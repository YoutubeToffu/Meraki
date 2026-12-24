'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSession, signOut } from 'next-auth/react'
import { cn } from '@/lib/utils'
import { LayoutGrid, LogOut, Sparkles } from 'lucide-react'
import { navSections, bottomNavItems, simpleNavSections, isItemActive, type NavItem } from '@/lib/navigation'
import { useSimpleMenu } from '@/components/layout/simple-menu'
import { sendJson } from '@/components/planner/types'
import { useToast } from '@/components/ui/use-toast'

function NavLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const isActive = isItemActive(pathname, item)
  return (
    <Link
      href={item.href}
      className={cn(
        'flex items-center space-x-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
        isActive
          ? 'bg-gray-800 text-white'
          : 'text-gray-400 hover:bg-gray-800 hover:text-white'
      )}
    >
      <item.icon className="h-5 w-5" />
      <span>{item.name}</span>
    </Link>
  )
}

// Leaves the short menu for everyone in the workspace. The Billing page brings it back.
function MoreTools() {
  const { toast } = useToast()
  const [busy, setBusy] = useState(false)
  const showAll = async () => {
    setBusy(true)
    try {
      await sendJson('/api/billing', 'PATCH', { simpleMenu: false })
      window.location.href = '/dashboard' // the menu is chosen on the server
    } catch (err) {
      toast({ title: (err as Error).message, variant: 'destructive' })
      setBusy(false)
    }
  }
  return (
    <button
      type="button"
      onClick={showAll}
      disabled={busy}
      className="flex w-full items-center space-x-3 rounded-lg px-3 py-2 text-left text-sm font-medium text-gray-400 transition-colors hover:bg-gray-800 hover:text-white disabled:opacity-50"
    >
      <LayoutGrid className="h-5 w-5" />
      <span>
        More tools
        <span className="block text-xs font-normal text-gray-500">Leads, email and meetings</span>
      </span>
    </button>
  )
}

export function Sidebar() {
  const pathname = usePathname() || ''
  const { data: session } = useSession()
  const simple = useSimpleMenu()

  const userName = session?.user?.name || 'User'
  const orgName = (session?.user as any)?.organizationName || 'Organization'
  const canChangeMenu = ['OWNER', 'ADMIN'].includes((session?.user as any)?.role)
  const initials = userName
    .split(' ')
    .map((n: string) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)

  return (
    <div className="flex h-full w-64 max-w-[85vw] flex-col bg-gray-900">
      {/* Logo */}
      <div className="flex h-16 items-center px-6">
        <Link href="/dashboard" className="flex items-center space-x-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          <span className="text-xl font-bold text-white">GrowZen AI</span>
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {(simple ? simpleNavSections : navSections).map((section, i) => (
          <div key={section.title ?? i} className="space-y-1">
            {section.title && (
              <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                {section.title}
              </p>
            )}
            {section.items.map((item) => (
              <NavLink key={item.href} item={item} pathname={pathname} />
            ))}
          </div>
        ))}
      </nav>

      {simple && canChangeMenu && (
        <div className="border-t border-gray-800 px-3 py-3">
          <MoreTools />
        </div>
      )}
      {!simple && (
        <div className="space-y-1 border-t border-gray-800 px-3 py-3">
          {bottomNavItems.map((item) => (
            <NavLink key={item.href} item={item} pathname={pathname} />
          ))}
        </div>
      )}

      {/* Footer */}
      <div className="border-t border-gray-800 p-4">
        <div className="flex items-center space-x-3">
          <Link
            href="/dashboard/settings"
            className="flex flex-1 min-w-0 items-center space-x-3 rounded-lg hover:bg-gray-800 transition-colors p-1 -m-1"
            title="View profile"
          >
            {(session?.user as any)?.image || (session?.user as any)?.avatar ? (
              <img
                src={(session?.user as any)?.image || (session?.user as any)?.avatar}
                alt={userName}
                className="h-9 w-9 rounded-full object-cover flex-shrink-0"
              />
            ) : (
              <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-blue-600 text-sm font-medium text-white">
                {initials}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="truncate text-sm font-medium text-white">{userName}</p>
              <p className="truncate text-xs text-gray-400">{orgName}</p>
            </div>
          </Link>
          <button
            onClick={() => signOut({ callbackUrl: '/auth/login' })}
            className="text-gray-400 hover:text-white transition-colors flex-shrink-0"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
