'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSession, signOut } from 'next-auth/react'
import { cn } from '@/lib/utils'
import { LogOut, Sparkles } from 'lucide-react'
import { navSections, bottomNavItems, moreToolsItem, simpleNavItems, isItemActive, type NavItem } from '@/lib/navigation'
import { useAccess } from '@/components/layout/access'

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

export function Sidebar() {
  const pathname = usePathname() || ''
  const { data: session } = useSession()
  const workspace = useAccess()
  const short = workspace.menu !== null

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
        {(short ? [{ title: undefined, items: simpleNavItems(workspace, workspace.menu ?? []) }] : navSections).map((section, i) => (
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

      {(!short || canChangeMenu) && (
        <div className="space-y-1 border-t border-gray-800 px-3 py-3">
          {(short ? [moreToolsItem] : bottomNavItems).map((item) => (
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
