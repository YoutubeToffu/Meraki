import { z } from 'zod'
import { editArticle, isBusy, MAX_PICTURES, removeArticle, requireArticle } from '@/lib/articles/service'
import { markdownToHtml } from '@/lib/articles/markdown'
import { plannerRoute } from '@/lib/planner/http'
import { PlannerError } from '@/lib/planner/service'
import { canCompose, isOwner, type SocialContext } from '@/lib/social/auth'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

type Params = { params: Promise<{ id: string }> }

const schema = z.object({
  title: z.string().trim().min(1, 'The article needs a title').max(150).optional(),
  summary: z.string().trim().max(300, 'Keep the description under 300 characters').optional(),
  body: z.string().trim().min(1, 'The article is empty').max(60_000, 'This article is too long').optional(),
})

// What is on the website changes only when the owner says so
async function requireEditor(ctx: SocialContext, id: string) {
  if (!canCompose(ctx)) throw new PlannerError('You cannot change this', 403)
  const article = await requireArticle(ctx.organizationId, id)
  if (article.status === 'PUBLISHED' && !isOwner(ctx)) throw new PlannerError('Only the owner can change a published article', 403)
}

// GET /api/articles/:id - One article with its text
export async function GET(_request: Request, props: Params) {
  const params = await props.params
  return plannerRoute(async ({ organizationId }) => {
    const { id, body, pictures, startedAt } = await requireArticle(organizationId, params.id)
    return { id, body, html: markdownToHtml(body || ''), picturesLeft: Math.max(0, MAX_PICTURES - pictures), busy: isBusy({ startedAt }) }
  })
}

// PATCH /api/articles/:id - Save changes, also on the website when it is published
export async function PATCH(request: Request, props: Params) {
  const params = await props.params
  return plannerRoute(async (ctx) => {
    await requireEditor(ctx, params.id)
    await editArticle(ctx.organizationId, params.id, schema.parse(await request.json()))
  })
}

// DELETE /api/articles/:id - Drop an idea or a draft
export async function DELETE(_request: Request, props: Params) {
  const params = await props.params
  return plannerRoute(async (ctx) => {
    await requireEditor(ctx, params.id)
    await removeArticle(ctx.organizationId, params.id)
  })
}
