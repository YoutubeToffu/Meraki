import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { articleDate, HostedShell } from '@/components/articles/hosted-shell'
import { blogPath, getHostedArticle, getHostedBlog } from '@/lib/articles/hosted'
import { markdownToHtml } from '@/lib/articles/markdown'
import { absoluteUrl } from '@/lib/site'

export const dynamic = 'force-dynamic'

type Params = { business: string; slug: string }
type Props = { params: Promise<Params> }

async function load({ business, slug }: Params) {
  const blog = await getHostedBlog(business)
  const article = blog && (await getHostedArticle(blog.id, slug))
  return blog && article ? { blog, article } : null
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const found = await load(params)
  if (!found) return {}
  const { blog, article } = found
  const url = blogPath(params.business, params.slug)
  const images = article.imageId ? [`/api/media/${article.imageId}.jpg`] : undefined
  return {
    title: { absolute: `${article.title} | ${blog.name}` },
    description: article.summary,
    keywords: null,
    alternates: { canonical: url },
    openGraph: { type: 'article', siteName: blog.name, url, title: article.title, description: article.summary, publishedTime: article.publishAt?.toISOString(), images },
    twitter: { card: 'summary_large_image', title: article.title, description: article.summary, images },
  }
}

export default async function HostedArticlePage(props: Props) {
  const params = await props.params
  const found = await load(params)
  if (!found) notFound()
  const { blog, article } = found
  const publisher = { '@type': 'Organization', name: blog.name, ...(blog.website ? { url: blog.website } : {}) }
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: article.title,
    description: article.summary,
    datePublished: article.publishAt?.toISOString(),
    dateModified: article.updatedAt.toISOString(),
    mainEntityOfPage: absoluteUrl(blogPath(params.business, params.slug)),
    ...(article.imageId ? { image: absoluteUrl(`/api/media/${article.imageId}.jpg`) } : {}),
    author: publisher,
    publisher,
  }
  const more = blog.articles.filter((a) => a.slug !== article.slug).slice(0, 3)
  return (
    <HostedShell blog={blog} business={params.business}>
      {/* "<" is written as a code, so a title cannot end the script */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <article className="mx-auto max-w-2xl">
        <h1 className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{article.title}</h1>
        {article.publishAt && <p className="mt-3 text-sm text-gray-500"><time dateTime={article.publishAt.toISOString()}>{articleDate(article.publishAt)}</time> · {blog.name}</p>}
        {article.imageId && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/media/${article.imageId}.jpg`} alt={article.imageAlt || ''} className="mt-6 aspect-video w-full rounded-lg bg-gray-100 object-cover" />
        )}
        {/* markdownToHtml escapes everything the customer or the AI wrote */}
        <div className="prose prose-gray mt-8 max-w-none" dangerouslySetInnerHTML={{ __html: markdownToHtml(article.body || '') }} />
      </article>
      {more.length > 0 && (
        <aside className="mx-auto mt-14 max-w-2xl border-t pt-8">
          <h2 className="font-semibold">Keep reading</h2>
          <ul className="mt-3 space-y-2">
            {more.map((a) => <li key={a.slug}><Link href={blogPath(params.business, a.slug)} className="underline underline-offset-4 hover:no-underline">{a.title}</Link></li>)}
          </ul>
        </aside>
      )}
    </HostedShell>
  )
}
