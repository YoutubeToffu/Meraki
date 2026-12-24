'use client'

import { usePathname, useRouter } from 'next/navigation'
import { Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { SectionTabs } from '@/components/layout/section-tabs'
import { useSimpleMenu } from '@/components/layout/simple-menu'

interface HeaderProps {
  title: string
  description?: string
  action?: React.ReactNode
}

export function Header({ title, description, action }: HeaderProps) {
  const router = useRouter()
  const pathname = usePathname()
  const simple = useSimpleMenu() !== null

  const searchLeads = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const query = String(new FormData(event.currentTarget).get('search') || '').trim()
    if (query) router.push(`/dashboard/leads?search=${encodeURIComponent(query)}`)
  }

  return (
    <header className="border-b bg-white">
      <div className="flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center space-x-4">
          <div className="min-w-0">
            <h1 className="text-xl font-semibold text-gray-900">{title}</h1>
            {description && (
              <p className="text-sm text-gray-500">{description}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-4">
          {/* Search (the Leads page has its own) */}
          {!simple && pathname !== '/dashboard/leads' && (
            <form onSubmit={searchLeads} role="search" className="relative hidden md:block">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                type="search"
                name="search"
                aria-label="Search leads"
                placeholder="Search leads..."
                className="w-64 pl-9"
              />
            </form>
          )}

          {/* Action */}
          {action && (
            <div className="flex flex-wrap items-center gap-2 [&>div]:flex-wrap [&>div]:gap-2 [&>div>*]:!ml-0">
              {action}
            </div>
          )}
        </div>
      </div>
      <SectionTabs />
    </header>
  )
}
