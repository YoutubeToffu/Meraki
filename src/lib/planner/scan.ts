import { z } from 'zod'
import { describeBusiness } from '@/lib/planner/ai'
import { cleanLogo } from '@/lib/planner/media'
import { fetchPublic, readWebsite } from '@/lib/website'

// People type "mybakery.com", so add https:// when it is missing
export const websiteAddress = z
  .string()
  .trim()
  .max(500)
  .transform((u) => (/^[a-z][a-z\d+.-]*:\/\//i.test(u) ? u : `https://${u}`))
  .refine((u) => /^https?:\/\/[^/?#\s]+\.[^/?#\s]+/i.test(u) && URL.canParse(u), 'That does not look like a website address. Try something like www.mybakery.com')

async function findLogo(urls: string[]): Promise<Buffer | null> {
  for (const url of urls) {
    try {
      const image = await fetchPublic(url, { accept: 'image/*', maxBytes: 2 * 1024 * 1024, timeoutMs: 6000 })
      if (image.ok && /^image\//i.test(image.contentType)) return await cleanLogo(image.body)
    } catch {
      // Not usable as a logo; try the next one
    }
  }
  return null
}

// Reads a business's website and works out its details, colours and logo.
export async function scanWebsite(url: string) {
  const site = await readWebsite(url)
  const [business, logo] = await Promise.all([describeBusiness(site.url, site.text), findLogo(site.logoUrls)])
  return { business, website: new URL(site.url).origin, colours: site.colours, logo }
}
