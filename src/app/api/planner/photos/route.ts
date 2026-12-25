import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { canCompose } from '@/lib/social/auth'
import { plannerRoute } from '@/lib/planner/http'
import { MAX_PHOTOS, saveLogo, savePhoto } from '@/lib/planner/media'
import { PlannerError } from '@/lib/planner/service'

export const dynamic = 'force-dynamic'
export const maxDuration = 30

const MAX_BYTES = 4 * 1024 * 1024 // the host refuses larger requests anyway

// POST /api/planner/photos?kind=logo|photo - The body is the picture itself
export async function POST(request: Request) {
  return plannerRoute(async (ctx) => {
    if (!canCompose(ctx)) throw new PlannerError('You cannot change this', 403)
    const kind = z.enum(['logo', 'photo']).parse(new URL(request.url).searchParams.get('kind'))
    const image = Buffer.from(await request.arrayBuffer())
    if (image.length === 0 || image.length > MAX_BYTES) throw new PlannerError('Choose a picture smaller than 4 MB', 413)
    if (kind === 'photo' && (await prisma.mediaAsset.count({ where: { organizationId: ctx.organizationId, kind: 'PHOTO' } })) >= MAX_PHOTOS) {
      throw new PlannerError(`You can keep up to ${MAX_PHOTOS} photos. Remove one first.`, 409)
    }
    try {
      return await (kind === 'logo' ? saveLogo : savePhoto)(ctx.organizationId, image)
    } catch (err) {
      console.error('Planner: picture could not be read:', err)
      throw new PlannerError('We could not read that picture. Try a JPG or PNG.', 422)
    }
  })
}

// DELETE /api/planner/photos?id= - Pictures already drawn with this photo keep it
export async function DELETE(request: Request) {
  return plannerRoute(async (ctx) => {
    if (!canCompose(ctx)) throw new PlannerError('You cannot change this', 403)
    const id = new URL(request.url).searchParams.get('id') || ''
    const { count } = await prisma.mediaAsset.deleteMany({ where: { id, organizationId: ctx.organizationId, kind: 'PHOTO' } })
    if (count === 0) throw new PlannerError('Photo not found', 404)
  })
}
