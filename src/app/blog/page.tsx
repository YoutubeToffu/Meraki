import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { SiteFooter, SiteHeader } from '@/components/marketing/site-shell'
import { formatDate, readingMinutes, sortedPosts } from '@/lib/blog'
import { SITE_NAME, absoluteUrl } from '@/lib/site'

export const metadata: Metadata = {
  title: 'Blog: SaaS Growth, Positioning & AI Outreach',
  description: 'Practical guides for SaaS founders on customer acquisition, positioning, AI-assisted outreach, and building a repeatable growth engine.',
  alternates: { canonical: '/blog', types: { 'application/rss+xml': '/blog/rss.xml' } },
  openGraph: { type: 'website', url: '/blog', title: `Blog | ${SITE_NAME}`, description: 'Practical guides for SaaS founders on growth, positioning, and AI-assisted outreach.' },
}

export default function BlogIndex() {
  const posts = sortedPosts()
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: `${SITE_NAME} Blog`,
    url: absoluteUrl('/blog'),
    blogPost: posts.map((p) => ({ '@type': 'BlogPosting', headline: p.title, url: absoluteUrl(`/blog/${p.slug}`), datePublished: p.date })),
  }

  return (
    <div className="mk min-h-screen bg-[#070c18] text-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-5 py-20 sm:px-8 sm:py-28">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-400">The GrowZen AI blog</p>
        <h1 className="mt-5 max-w-3xl text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">Practical growth guides for SaaS founders.</h1>
        <p className="mt-6 max-w-2xl text-base leading-8 text-slate-400">Clear, honest advice on finding customers, sharpening positioning, and using AI in your growth work. No hype and no guaranteed outcomes.</p>

        <div className="mt-14 grid gap-6 md:grid-cols-2">
          {posts.map((post) => (
            <article key={post.slug} className="group relative flex flex-col rounded-3xl border border-white/10 bg-[#101a2d] p-7 transition hover:border-blue-400/40">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-400">{post.category}</p>
              <h2 className="mt-4 text-xl font-semibold leading-snug tracking-tight">
                <Link href={`/blog/${post.slug}`} className="after:absolute after:inset-0">{post.title}</Link>
              </h2>
              <p className="mt-3 flex-1 text-sm leading-7 text-slate-400">{post.description}</p>
              <div className="mt-6 flex items-center justify-between text-xs text-slate-400">
                <span><time dateTime={post.date}>{formatDate(post.date)}</time> · {readingMinutes(post)} min read</span>
                <ArrowRight className="h-4 w-4 text-blue-400 transition group-hover:translate-x-1" />
              </div>
            </article>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
