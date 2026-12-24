import { z } from 'zod'
import { canCompose } from '@/lib/social/auth'
import { describeBusiness } from '@/lib/planner/ai'
import { plannerRoute } from '@/lib/planner/http'
import { saveLogo } from '@/lib/planner/media'
import { PlannerError } from '@/lib/planner/service'
import { fetchPublic, readWebsite } from '@/lib/website'

export const dynamic = 'force-dynamic'
export const maxDuration = 90

const schema = z.object({
  // People type "mybakery.com", so add https:// when it is missing
  url: z
    .string()
    .trim()
    .max(500)
    .transform((u) => (/^[a-z][a-z\d+.-]*:\/\//i.test(u) ? u : `https://${u}`))
    .refine((u) => /^https?:\/\/[^/?#\s]+\.[^/?#\s]+/i.test(u) && URL.canParse(u), 'That does not look like a website address. Try something like www.mybakery.com'),
})

async function findLogo(organizationId: string, urls: string[]): Promise<string | null> {
  for (const url of urls) {
    try {
      const image = await fetchPublic(url, { accept: 'image/*', maxBytes: 2 * 1024 * 1024, timeoutMs: 6000 })
      if (image.ok && /^image\//i.test(image.contentType)) return (await saveLogo(organizationId, image.body)).id
    } catch {
      // Not usable as a logo; try the next one
    }
  }
  return null
}

// POST /api/planner/scan - Read the customer's website and suggest their business details
export async function POST(request: Request) {
  return plannerRoute(async (ctx) => {
    if (!canCompose(ctx)) throw new PlannerError('You cannot change this', 403)
    const { url } = schema.parse(await request.json())
    const site = await readWebsite(url)
    const [business, logoId] = await Promise.all([
      describeBusiness(site.url, site.text),
      findLogo(ctx.organizationId, site.logoUrls),
    ])
    return { ...business, website: new URL(site.url).origin, colours: site.colours, logoId }
  })
}
