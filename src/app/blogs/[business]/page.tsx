import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { articleDate, HostedShell } from '@/components/articles/hosted-shell'
import { blogPath, getHostedBlog } from '@/lib/articles/hosted'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ business: string }> }

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const blog = await getHostedBlog(params.business)
  if (!blog) return {}
  const title = `${blog.name} blog`
  const description = blog.description.slice(0, 160)
  const url = blogPath(params.business)
  return { title: { absolute: title }, description, keywords: null, alternates: { canonical: url }, openGraph: { type: 'website', siteName: blog.name, url, title, description } }
}

export default async function HostedBlogPage(props: Props) {
  const params = await props.params
  const blog = await getHostedBlog(params.business)
  if (!blog) notFound()
  return (
    <HostedShell blog={blog} business={params.business}>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">From our blog</h1>
      <ul className="mt-8 grid gap-8 sm:grid-cols-2">
        {blog.articles.map((a) => (
          <li key={a.slug} className="relative space-y-3">
            {a.imageId && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/api/media/${a.imageId}.jpg`} alt={a.imageAlt || ''} loading="lazy" className="aspect-video w-full rounded-lg bg-gray-100 object-cover" />
            )}
            <h2 className="text-xl font-semibold leading-snug"><Link href={blogPath(params.business, a.slug)} className="after:absolute after:inset-0 hover:underline">{a.title}</Link></h2>
            <p className="text-sm leading-6 text-gray-600">{a.summary}</p>
            {a.publishAt && <p className="text-xs text-gray-500"><time dateTime={a.publishAt.toISOString()}>{articleDate(a.publishAt)}</time></p>}
          </li>
        ))}
      </ul>
    </HostedShell>
  )
}
