import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { canCompose } from '@/lib/social/auth'
import { plannerRoute } from '@/lib/planner/http'
import { mediaUrl } from '@/lib/planner/media'
import { PlannerError } from '@/lib/planner/service'
import { listUpdates, publishUpdate } from '@/lib/google-business/api'
import { requireBusinessPlan, requireLocation } from '@/lib/google-business/connection'
import { MAX_UPDATE_LENGTH } from '@/lib/google-business/limits'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// GET /api/google-business/updates - The latest updates on the profile
export async function GET() {
  return plannerRoute(async (ctx) => {
    const { row, location } = await requireLocation(ctx.organizationId)
    return listUpdates(row, location)
  })
}

const updateSchema = z.object({
  text: z.string().trim().min(1, 'Write your update first').max(MAX_UPDATE_LENGTH, `Keep it under ${MAX_UPDATE_LENGTH} characters`),
  photoId: z.string().nullable(),
  button: z.enum(['none', 'link', 'call']),
  link: z.string().trim().nullable(),
}).refine((v) => v.button !== 'link' || z.url({ protocol: /^https?$/ }).safeParse(v.link).success, 'Enter a full link, starting with https://')

// POST /api/google-business/updates - Publish an update the person has read and approved
export async function POST(request: Request) {
  return plannerRoute(async (ctx) => {
    if (!canCompose(ctx)) throw new PlannerError('You cannot publish updates', 403)
    const { photoId, ...update } = updateSchema.parse(await request.json())
    await requireBusinessPlan(ctx.organizationId)
    const { row, location } = await requireLocation(ctx.organizationId)
    if (photoId && !(await prisma.mediaAsset.count({ where: { id: photoId, organizationId: ctx.organizationId, kind: 'PHOTO' } }))) {
      throw new PlannerError('That photo was not found', 404)
    }
    return publishUpdate(row, location, { ...update, photoUrl: photoId ? mediaUrl(photoId) : null })
  })
}
