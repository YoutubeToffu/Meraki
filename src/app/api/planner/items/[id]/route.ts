import { z } from 'zod'
import { canCompose } from '@/lib/social/auth'
import { CARD_LAYOUTS, MAX_SLIDES } from '@/lib/planner/card'
import { plannerRoute } from '@/lib/planner/http'
import { PLANNER_PLATFORMS } from '@/lib/planner/platforms'
import { deleteItem, editItem, PlannerError } from '@/lib/planner/service'

export const dynamic = 'force-dynamic'

const schema = z.object({
  texts: z.partialRecord(z.enum(PLANNER_PLATFORMS), z.string().max(70000)).optional(),
  headline: z.string().trim().min(1, 'Write the words for the picture').max(90).optional(),
  subline: z.string().trim().max(120).nullish(),
  layout: z.enum(CARD_LAYOUTS).optional(),
  photoId: z.string().nullish(),
  slides: z
    .array(z.object({
      title: z.string().trim().min(1, 'Every picture needs a title').max(60),
      text: z.string().trim().max(160),
    }))
    .min(1)
    .max(MAX_SLIDES)
    .nullish(),
  day: z.iso.date('Choose a day').optional(),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Choose a time').optional(),
})

// PATCH /api/planner/items/:id - Edit a post. It needs approval again afterwards.
export async function PATCH(request: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  return plannerRoute(async (ctx) => {
    if (!canCompose(ctx)) throw new PlannerError('You cannot change this', 403)
    await editItem(ctx.organizationId, ctx.userId, params.id, schema.parse(await request.json()))
  })
}

// DELETE /api/planner/items/:id
export async function DELETE(_request: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  return plannerRoute(async (ctx) => {
    if (!canCompose(ctx)) throw new PlannerError('You cannot change this', 403)
    await deleteItem(ctx.organizationId, params.id)
  })
}
