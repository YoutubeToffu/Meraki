import { createHmac, randomBytes } from 'crypto'
import { cookies, headers } from 'next/headers'
import { Prisma, type PlannerTrial } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { planIdeas, readIdeas, writePosts, type BusinessDetails, type PlannedPost } from '@/lib/planner/ai'
import { drawCard } from '@/lib/planner/card'
import { isPlannerPlatform } from '@/lib/planner/platforms'
import { scanWebsite } from '@/lib/planner/scan'
import { isTimeZone, planDays } from '@/lib/planner/schedule'
import { shareToken, sharedId } from '@/lib/planner/share'
import { cardSpec, createItem, FREE_POSTS, PlannerError, unwrittenIdeas } from '@/lib/planner/service'
import { countPromotion } from '@/lib/promotions'

// A free plan made before sign-up. It lives in PlannerTrial until the visitor saves it to an account.

const COOKIE = 'gz_plan'
const DAY_MS = 24 * 60 * 60 * 1000
const KEEP_DAYS = 14 // how long a visitor can come back to an unsaved plan
const COUNT_DAYS = 30 // rows stay this long so the limits below can count them
const WRITING_TIMEOUT_MS = 5 * 60 * 1000

// Every plan is paid AI work for someone we do not know yet
const PLANS_PER_VISITOR = 3 // a day
const TRIES_PER_VISITOR = 10 // a day, including websites we could not read
const PLANS_PER_WEBSITE = 5 // in COUNT_DAYS, not counting copies
const PLANS_PER_DAY = Number(process.env.FREE_PLANS_PER_DAY) || 100 // everyone together
const WRITES_PER_PLAN = 3

type StoredPost = PlannedPost

// ── The visitor's cookie ─────────────────────────────────────────────

const trialId = async () => (await cookies()).get(COOKIE)?.value ?? null

async function rememberTrial(id: string) {
  const jar = await cookies()
  jar.set(COOKIE, id, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: (KEEP_DAYS * DAY_MS) / 1000,
  })
}
export const forgetTrial = async () => (await cookies()).delete(COOKIE)

export async function currentTrial(trial?: string): Promise<PlannerTrial | null> {
  const id = trial ?? (await trialId())
  if (!id) return null
  return prisma.plannerTrial.findFirst({
    where: { id, claimedAt: null, details: { not: Prisma.DbNull }, createdAt: { gt: new Date(Date.now() - KEEP_DAYS * DAY_MS) } },
  })
}

// We keep a scrambled form of the address, only to count plans.
async function visitorKey(): Promise<string> {
  const h = await headers()
  const ip = h.get('x-real-ip') || h.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown'
  return createHmac('sha256', process.env.NEXTAUTH_SECRET || 'local').update(`free-plan:${ip}`).digest('hex').slice(0, 32)
}

// ── Making the plan ──────────────────────────────────────────────────

// The promotion that brought the visitor is kept beside the business details
type StoredDetails = BusinessDetails & { source?: string }
function detailsOf(trial: PlannerTrial): BusinessDetails {
  const { source: _source, ...details } = trial.details as unknown as StoredDetails
  return details
}
export const sourceOf = (trial: PlannerTrial) => (trial.details as unknown as StoredDetails | null)?.source ?? null
const postsOf = (trial: PlannerTrial) => (trial.posts ?? []) as unknown as StoredPost[]
const json = (value: unknown) => value as Prisma.InputJsonValue

const siteOf = (website: string) => new URL(website).hostname.toLowerCase().replace(/^www\./, '')

function newDetails(found: Partial<BusinessDetails> & { name: string; description: string }, timezone: string): BusinessDetails {
  return {
    website: null, industry: null, services: [], area: null, audience: null, tone: 'friendly', promotions: null,
    primaryColor: '#1d4ed8', accentColor: '#f59e0b', logoId: null, platforms: ['FACEBOOK', 'INSTAGRAM'], accountIds: [],
    postsPerWeek: 5, postTime: '10:00', timezone, ...found,
  }
}

// Counts this try against the limits. The lock stops several requests at once from slipping past them.
async function reserve(site: string | null, limits: 'all' | 'tries' | 'none' = 'all'): Promise<string> {
  const id = randomBytes(24).toString('base64url')
  const visitor = await visitorKey()
  const now = Date.now()
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('planner-trial'))`
    await tx.plannerTrial.deleteMany({ where: { createdAt: { lt: new Date(now - COUNT_DAYS * DAY_MS) } } })
    const today = { createdAt: { gt: new Date(now - DAY_MS) } }
    const made = { status: { not: 'FAILED' as const } }
    const [mine, tries, everyone, website] = await Promise.all([
      tx.plannerTrial.count({ where: { ...today, ...made, visitor } }),
      tx.plannerTrial.count({ where: { ...today, visitor } }),
      tx.plannerTrial.count({ where: { ...today, ...made } }),
      site ? tx.plannerTrial.count({ where: { ...made, site, attempts: { gt: 0 } } }) : 0,
    ])
    if (limits !== 'none' && (tries >= TRIES_PER_VISITOR || (limits === 'all' && mine >= PLANS_PER_VISITOR))) {
      throw new PlannerError('You have made several free plans today. Please try again tomorrow.', 429)
    }
    if (limits === 'all' && website >= PLANS_PER_WEBSITE) {
      throw new PlannerError('Free plans were already made for this website. If it is yours, sign in or contact us and we will help.', 429)
    }
    if (limits === 'all' && everyone >= PLANS_PER_DAY) {
      throw new PlannerError('Many people are making plans today. Please try again tomorrow.', 429)
    }
    await tx.plannerTrial.create({ data: { id, visitor, site } })
  })
  return id
}

export type StartInput = { timezone: string } & ({ url: string } | { name: string; description: string })

// Step 1: read the website, or take the visitor's own words.
// The people who run GrowZen AI make plans for other businesses, so the visitor limits and counts skip them.
export async function startTrial(input: StartInput, { source, owner }: { source: string; owner: boolean }) {
  const timezone = isTimeZone(input.timezone) ? input.timezone : 'UTC'
  const site = 'url' in input ? siteOf(input.url) : null
  const id = await reserve(site, owner ? 'none' : 'all')
  const from = owner ? {} : { source }
  try {
    if ('url' in input) {
      // Someone made a plan for the same website today, so there is no need to pay for it twice
      const same = await prisma.plannerTrial.findFirst({
        where: { site, status: 'READY', claimedAt: null, createdAt: { gt: new Date(Date.now() - DAY_MS) } },
        orderBy: { createdAt: 'desc' },
      })
      if (same && detailsOf(same).timezone === timezone) {
        await prisma.plannerTrial.update({
          where: { id },
          data: { status: 'READY', details: json({ ...detailsOf(same), ...from }), posts: json(same.posts), ideas: json(same.ideas), logo: same.logo },
        })
      } else {
        const { business, website, colours, logo } = await scanWebsite(input.url)
        if (business.description.length < 10) {
          throw new PlannerError('We could not tell from that page what the business does. Describe it in your own words instead.', 422)
        }
        const details = newDetails(
          {
            ...business,
            name: business.name || siteOf(website),
            website,
            ...(colours[0] ? { primaryColor: colours[0] } : {}),
            ...(colours[1] ? { accentColor: colours[1] } : {}),
          },
          timezone,
        )
        await prisma.plannerTrial.update({ where: { id }, data: { details: json({ ...details, ...from }), logo } })
      }
    } else {
      const details = newDetails({ name: input.name, description: input.description }, timezone)
      await prisma.plannerTrial.update({ where: { id }, data: { details: json({ ...details, ...from }) } })
    }
  } catch (err) {
    await prisma.plannerTrial.update({ where: { id }, data: { status: 'FAILED' } })
    throw err
  }
  await rememberTrial(id)
  if (!owner) await countPromotion('plan', source)
  return describeTrial(await currentTrial(id))
}

// ── Sharing it ───────────────────────────────────────────────────────

export async function sharedTrial(token: string): Promise<PlannerTrial | null> {
  const id = sharedId(token)
  const trial = id ? await currentTrial(id) : null
  return trial?.status === 'READY' ? trial : null
}

// The person who opens a shared plan keeps a copy, so the link goes on working for everyone else.
export async function copySharedTrial(token: string, source: string) {
  const shared = await sharedTrial(token)
  if (!shared) throw new PlannerError('This plan is no longer here. You can make a new one for your business.', 404)
  const id = await reserve(null, 'tries')
  await prisma.plannerTrial.update({
    where: { id },
    data: {
      status: 'READY', details: json({ ...detailsOf(shared), source }), posts: json(shared.posts), ideas: json(shared.ideas), logo: shared.logo,
    },
  })
  await rememberTrial(id)
}

// Step 2: plan the month and write the first posts.
export async function writeTrial() {
  const trial = await currentTrial()
  if (!trial) throw new PlannerError('Your plan was not found. Please start again.', 404)
  if (trial.status === 'READY') return describeTrial(trial)

  // Only one request at a time does the writing
  const claimed = await prisma.plannerTrial.updateMany({
    where: {
      id: trial.id,
      claimedAt: null,
      attempts: { lt: WRITES_PER_PLAN },
      OR: [{ status: { in: ['READ', 'FAILED'] } }, { status: 'WRITING', startedAt: { lt: new Date(Date.now() - WRITING_TIMEOUT_MS) } }],
    },
    data: { status: 'WRITING', startedAt: new Date(), attempts: { increment: 1 } },
  })
  if (claimed.count === 0) {
    const now = await currentTrial(trial.id)
    if (now?.status === 'WRITING' || now?.status === 'READY') return describeTrial(now)
    throw new PlannerError('We could not write your posts. Please contact us and we will help.', 502)
  }
  try {
    const details = detailsOf(trial)
    const days = planDays({ now: new Date(), timezone: details.timezone, postsPerWeek: details.postsPerWeek, taken: [] })
    const ideas = await planIdeas(details, days, [])
    const posts = await writePosts(details, ideas.slice(0, FREE_POSTS), details.platforms.filter(isPlannerPlatform))
    if (ideas.length < days.length / 2 || posts.length < 2) {
      throw new PlannerError('We could not write your posts just now. Please try again.', 502)
    }
    await prisma.plannerTrial.update({
      where: { id: trial.id },
      data: { status: 'READY', posts: json(posts), ideas: json(unwrittenIdeas(ideas, posts)) },
    })
  } catch (err) {
    await prisma.plannerTrial.update({ where: { id: trial.id }, data: { status: 'FAILED' } })
    throw err
  }
  return describeTrial(await currentTrial(trial.id))
}

export type TrialView = {
  status: 'READ' | 'WRITING' | 'READY' | 'FAILED'
  name: string
  industry: string | null
  website: string | null
  posts: { day: string; theme: string; headline: string; texts: Record<string, string> }[]
  topics: { day: string; theme: string; headline: string }[]
  token: string | null // for its link, once the posts are written
}

// What the visitor sees. A write that was cut off counts as failed, so they can try again.
export function describeTrial(trial: PlannerTrial | null): TrialView | null {
  if (!trial?.details) return null
  const details = detailsOf(trial)
  const stuck = trial.status === 'WRITING' && (trial.startedAt?.getTime() ?? 0) < Date.now() - WRITING_TIMEOUT_MS
  return {
    status: stuck ? 'FAILED' : trial.status,
    name: details.name,
    industry: details.industry || null,
    website: details.website,
    posts: postsOf(trial).map(({ day, theme, headline, texts }) => ({ day, theme, headline, texts: texts as Record<string, string> })),
    topics: readIdeas(trial.ideas).map(({ day, theme, headline }) => ({ day, theme, headline })),
    token: trial.status === 'READY' ? shareToken(trial.id) : null,
  }
}

export async function drawTrialCard(index: number, trial: PlannerTrial | null): Promise<Buffer | null> {
  const post = trial && postsOf(trial)[index]
  if (!trial || !post) return null
  const { name, website, primaryColor, accentColor } = detailsOf(trial)
  return drawCard(cardSpec(index, post, []), {
    name, website, primaryColor, accentColor, logo: trial.logo ? Buffer.from(trial.logo) : null, photo: null,
  })
}

// ── Saving it to a new account ───────────────────────────────────────

export async function claimTrial(tx: Prisma.TransactionClient, trial: PlannerTrial, owner: { organizationId: string; userId: string }) {
  if (trial.status !== 'READY') throw new PlannerError('Your posts are still being written', 409)
  // The content moves to the account. The empty row stays only for counting.
  const claimed = await tx.plannerTrial.updateMany({
    where: { id: trial.id, claimedAt: null },
    data: { claimedAt: new Date(), details: Prisma.DbNull, posts: Prisma.DbNull, ideas: Prisma.DbNull, logo: null },
  })
  if (claimed.count === 0) throw new PlannerError('This plan was already saved. Please sign in.', 409)

  const { organizationId, userId } = owner
  const logo = trial.logo
    ? await tx.mediaAsset.create({ data: { organizationId, kind: 'LOGO', mimeType: 'image/png', data: trial.logo }, select: { id: true } })
    : null
  const details = { ...detailsOf(trial), logoId: logo?.id ?? null }
  await tx.businessProfile.create({ data: { ...details, organizationId } })
  const plan = await tx.contentPlan.create({ data: { organizationId, status: 'READY', ideas: json(trial.ideas ?? []) } })
  const posts = postsOf(trial)
  for (let index = 0; index < posts.length; index++) {
    await createItem(tx, {
      organizationId, userId, planId: plan.id, profile: details, platforms: details.platforms.filter(isPlannerPlatform),
      post: posts[index], spec: cardSpec(index, posts[index], []),
    })
  }
}
