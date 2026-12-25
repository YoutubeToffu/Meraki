import Link from 'next/link'
import { blogPath, type HostedBlog } from '@/lib/articles/hosted'
import { SITE_NAME } from '@/lib/site'

/** The frame of a blog we host: the customer's name and colors, with a way back to their own website. */
export function HostedShell({ blog, business, children }: { blog: HostedBlog; business: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-white text-gray-900">
      <header className="border-b border-t-4" style={{ borderTopColor: blog.primaryColor }}>
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 px-5 py-4">
          <Link href={blogPath(business)} className="flex items-center gap-3 text-lg font-semibold">
            {blog.logoId && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/api/media/${blog.logoId}.png`} alt="" className="h-9 max-w-[140px] object-contain" />
            )}
            {blog.name}
          </Link>
          {blog.website && <a href={blog.website} className="text-sm font-medium underline underline-offset-4 hover:no-underline">Visit our website</a>}
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-10 sm:py-14">{children}</main>
      <footer className="border-t px-5 py-6 text-center text-xs text-gray-500">
        {blog.name}. Blog hosted by <Link href="/" className="underline">{SITE_NAME}</Link>
      </footer>
    </div>
  )
}

export const articleDate = (date: Date) => date.toLocaleDateString('en-US', { dateStyle: 'long' })
