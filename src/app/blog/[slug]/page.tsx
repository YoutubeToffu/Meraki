import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { SiteFooter, SiteHeader } from '@/components/marketing/site-shell'
import { formatDate, getPost, posts, readingMinutes, sortedPosts } from '@/lib/blog'
import { SITE_NAME, absoluteUrl } from '@/lib/site'

export const dynamicParams = false

export function generateStaticParams() {
  return posts.map((p) => ({ slug: p.slug }))
}

export async function generateMetadata(props: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const params = await props.params
  const post = getPost(params.slug)
  if (!post) return {}
  return {
    title: post.title,
    description: post.description,
    keywords: post.keywords,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: { type: 'article', url: `/blog/${post.slug}`, title: post.title, description: post.description, publishedTime: post.date, authors: [SITE_NAME] },
    twitter: { card: 'summary_large_image', title: post.title, description: post.description },
  }
}

export default async function BlogPostPage(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params
  const post = getPost(params.slug)
  if (!post) notFound()

  const related = sortedPosts().filter((p) => p.slug !== post.slug).slice(0, 2)
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: post.title,
      description: post.description,
      datePublished: post.date,
      dateModified: post.date,
      keywords: post.keywords.join(', '),
      mainEntityOfPage: absoluteUrl(`/blog/${post.slug}`),
      image: absoluteUrl('/opengraph-image.png'),
      author: { '@type': 'Organization', name: SITE_NAME, url: absoluteUrl('/') },
      publisher: { '@type': 'Organization', name: SITE_NAME, url: absoluteUrl('/') },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteUrl('/') },
        { '@type': 'ListItem', position: 2, name: 'Blog', item: absoluteUrl('/blog') },
        { '@type': 'ListItem', position: 3, name: post.title, item: absoluteUrl(`/blog/${post.slug}`) },
      ],
    },
  ]

  return (
    <div className="mk min-h-screen bg-[#070c18] text-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <SiteHeader />
      <main>
        <article className="mx-auto max-w-3xl px-5 py-16 sm:px-8 sm:py-24">
          <nav aria-label="Breadcrumb">
            <Link href="/blog" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft className="h-4 w-4" /> All articles</Link>
          </nav>
          <header className="mt-8">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-400">{post.category}</p>
            <h1 className="mt-4 text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">{post.title}</h1>
            <p className="mt-5 text-sm text-slate-400"><time dateTime={post.date}>{formatDate(post.date)}</time> · {readingMinutes(post)} min read · By {SITE_NAME}</p>
          </header>

          <p className="mt-10 text-lg leading-8 text-slate-300">{post.intro}</p>

          {post.sections.map((section) => (
            <section key={section.heading} className="mt-12">
              <h2 className="text-2xl font-semibold tracking-tight">{section.heading}</h2>
              {section.paragraphs.map((p) => <p key={p} className="mt-4 text-base leading-8 text-slate-400">{p}</p>)}
              {section.bullets && (
                <ul className="mt-5 space-y-3 text-base leading-7 text-slate-400">
                  {section.bullets.map((b) => (
                    <li key={b} className="flex gap-3"><span aria-hidden="true" className="mt-3 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-400" />{b}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          <section className="mt-14 rounded-3xl border border-white/10 bg-[#101a2d] p-7">
            <h2 className="text-lg font-semibold">The takeaway</h2>
            <p className="mt-3 text-base leading-8 text-slate-400">{post.takeaway}</p>
          </section>

          <aside className="mk-panel mt-12 rounded-3xl bg-gradient-to-br from-[#1a2147] to-[#2a3a8f] p-8 text-center">
            <h2 className="text-2xl font-semibold tracking-tight">Want help building your growth engine?</h2>
            <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-slate-300">Explore the 30-Day Growth Sprint and see whether it fits your product.</p>
            <Link href="/contact?plan=sprint" className="mt-6 inline-flex items-center gap-2 rounded-full bg-blue-500 px-6 py-3 text-sm font-semibold text-white transition hover:bg-blue-400">Start Your Growth Sprint <ArrowRight className="h-4 w-4" /></Link>
          </aside>
        </article>

        {related.length > 0 && (
          <section className="border-t border-white/[0.07] bg-[#0c1424]">
            <div className="mx-auto max-w-5xl px-5 py-16 sm:px-8">
              <h2 className="text-xl font-semibold tracking-tight">Keep reading</h2>
              <div className="mt-6 grid gap-5 md:grid-cols-2">
                {related.map((p) => (
                  <Link key={p.slug} href={`/blog/${p.slug}`} className="rounded-2xl border border-white/10 bg-[#101a2d] p-6 transition hover:border-blue-400/40">
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-400">{p.category}</p>
                    <p className="mt-3 text-base font-semibold leading-snug">{p.title}</p>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>
      <SiteFooter />
    </div>
  )
}
