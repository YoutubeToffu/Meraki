import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { canCompose } from '@/lib/social/auth'
import { plannerRoute } from '@/lib/planner/http'
import { scanWebsite, websiteAddress } from '@/lib/planner/scan'
import { PlannerError } from '@/lib/planner/service'

export const dynamic = 'force-dynamic'
export const maxDuration = 90

const schema = z.object({ url: websiteAddress })

// POST /api/planner/scan - Read the customer's website and suggest their business details
export async function POST(request: Request) {
  return plannerRoute(async (ctx) => {
    if (!canCompose(ctx)) throw new PlannerError('You cannot change this', 403)
    const { url } = schema.parse(await request.json())
    const { business, website, colours, logo } = await scanWebsite(url)
    const saved = logo
      ? await prisma.mediaAsset.create({
          data: { organizationId: ctx.organizationId, kind: 'LOGO', mimeType: 'image/png', data: logo },
          select: { id: true },
        })
      : null
    return { ...business, website, colours, logoId: saved?.id ?? null }
  })
}
