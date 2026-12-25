import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: ['/', '/api/media/'], disallow: ['/dashboard', '/api', '/auth', '/forms'] },
        sitemap: `${SITE_URL}/sitemap.xml`,
        host: SITE_URL,
  }
}
