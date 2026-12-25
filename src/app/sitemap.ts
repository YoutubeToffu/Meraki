import type { MetadataRoute } from 'next'
import { hostedAddresses } from '@/lib/articles/hosted'
import { posts } from '@/lib/blog'
import { GROW, GROW_IDS } from '@/lib/grow'
import { absoluteUrl } from '@/lib/site'

export const dynamic = 'force-dynamic'

// Articles on the blogs we host for customers
async function customerArticles() {
  try {
    return await hostedAddresses()
  } catch (err) {
    console.error('Sitemap: customer articles could not be read:', err)
    return []
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return [
    { url: absoluteUrl('/'), changeFrequency: 'monthly', priority: 1 },
    ...GROW_IDS.map((id) => ({ url: absoluteUrl(GROW[id].href), changeFrequency: 'monthly' as const, priority: 0.9 })),
    { url: absoluteUrl('/build-my-posts'), changeFrequency: 'monthly', priority: 0.9 },
    { url: absoluteUrl('/blog'), changeFrequency: 'weekly', priority: 0.8 },
    { url: absoluteUrl('/contact'), changeFrequency: 'yearly', priority: 0.7 },
    { url: absoluteUrl('/privacy'), changeFrequency: 'yearly', priority: 0.3 },
    ...posts.map((p) => ({ url: absoluteUrl(`/blog/${p.slug}`), lastModified: new Date(p.date), changeFrequency: 'monthly' as const, priority: 0.7 })),
    ...(await customerArticles()).map((a) => ({ url: absoluteUrl(a.path), lastModified: a.updatedAt, changeFrequency: 'monthly' as const, priority: 0.5 })),
  ]
}
