import { z } from 'zod'
import { publishArticle, takeDown } from '@/lib/articles/service'
import { plannerRoute } from '@/lib/planner/http'
import { PlannerError } from '@/lib/planner/service'
import { isOwner, type SocialContext } from '@/lib/social/auth'

export const dynamic = 'force-dynamic'
export const maxDuration = 180

const schema = z.object({
  site: z.string().max(500).nullable(),
  when: z
    .object({ day: z.iso.date('Choose a day'), time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Choose a time') })
    .nullable(),
})

function requireOwner(ctx: SocialContext) {
  if (!isOwner(ctx)) throw new PlannerError('Only the owner can approve and publish articles', 403)
}

// POST /api/articles/:id/publish - Approve an article and put it on the customer's blog, now or on a set day
export async function POST(request: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  return plannerRoute(async (ctx) => {
    requireOwner(ctx)
    return publishArticle(ctx.organizationId, params.id, schema.parse(await request.json()))
  })
}

// DELETE /api/articles/:id/publish - Take it off the website again
export async function DELETE(_request: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  return plannerRoute(async (ctx) => {
    requireOwner(ctx)
    await takeDown(ctx.organizationId, params.id)
  })
}
