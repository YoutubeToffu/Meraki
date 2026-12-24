import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { canCompose } from '@/lib/social/auth'
import { plannerRoute } from '@/lib/planner/http'
import { redrawUnpublishedCards } from '@/lib/planner/media'
import { PLANNER_PLATFORMS, PLANNER_TONES } from '@/lib/planner/platforms'
import { isTimeZone, POSTS_PER_WEEK } from '@/lib/planner/schedule'
import { moveUpcomingPosts, PlannerError, syncTargets } from '@/lib/planner/service'

export const dynamic = 'force-dynamic'

const optional = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null)
const colour = z.string().regex(/^#[0-9a-f]{6}$/i, 'Choose a color').transform((c) => c.toLowerCase())

const schema = z.object({
  website: optional(500),
  name: z.string().trim().min(1, 'Enter your business name').max(120),
  industry: optional(80),
  description: z.string().trim().min(10, 'Write a sentence about what your business does').max(1000),
  services: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  area: optional(120),
  audience: optional(200),
  tone: z.enum(PLANNER_TONES),
  promotions: optional(600),
  primaryColor: colour,
  accentColor: colour,
  logoId: z.string().nullish().transform((v) => v || null),
  platforms: z.array(z.enum(PLANNER_PLATFORMS)).min(1, 'Choose at least one social network'),
  accountIds: z.array(z.string()).max(20).optional(),
  postsPerWeek: z.number().refine((n) => (POSTS_PER_WEEK as readonly number[]).includes(n), 'Choose how often to post'),
  postTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Choose a time'),
  timezone: z.string().refine(isTimeZone, 'Unknown time zone'),
})

// PUT /api/planner/profile - Save the business details the posts are written from
export async function PUT(request: Request) {
  return plannerRoute(async (ctx) => {
    if (!canCompose(ctx)) throw new PlannerError('You cannot change this', 403)
    const input = schema.parse(await request.json())
    const { organizationId } = ctx
    if (input.logoId && !(await prisma.mediaAsset.count({ where: { id: input.logoId, organizationId, kind: 'LOGO' } }))) {
      throw new PlannerError('That logo was not found', 404)
    }
    const before = await prisma.businessProfile.findUnique({ where: { organizationId } })
    const profile = await prisma.$transaction(
      async (tx) => {
        const saved = await tx.businessProfile.upsert({
          where: { organizationId },
          create: { ...input, organizationId },
          update: input,
        })
        if (before) await moveUpcomingPosts(tx, before, saved)
        return saved
      },
      { timeout: 30_000, maxWait: 10_000 },
    )
    const brand = ['name', 'website', 'primaryColor', 'accentColor', 'logoId'] as const
    if (before && brand.some((k) => before[k] !== profile[k])) await redrawUnpublishedCards(organizationId)
    // Leftovers from earlier scans and uploads
    await prisma.mediaAsset.deleteMany({
      where: { organizationId, kind: 'LOGO', ...(profile.logoId ? { id: { not: profile.logoId } } : {}) },
    })
    await syncTargets(organizationId)
    return profile
  })
}

// PATCH /api/planner/profile - Pick which connected accounts the posts go to
export async function PATCH(request: Request) {
  return plannerRoute(async (ctx) => {
    if (ctx.role !== 'OWNER' && ctx.role !== 'ADMIN') throw new PlannerError('Only owners and admins can choose accounts', 403)
    const { accountIds } = z.object({ accountIds: z.array(z.string()).max(20) }).parse(await request.json())
    await prisma.businessProfile.updateMany({ where: { organizationId: ctx.organizationId }, data: { accountIds } })
    await syncTargets(ctx.organizationId)
  })
}
