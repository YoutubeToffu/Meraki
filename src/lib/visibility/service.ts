import { Prisma, type VisibilityCheck, type VisibilityCheckKind } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { areWeeklyChecksOn } from '@/lib/cron-auth'
import { ownsProduct, ownsWhere } from '@/lib/access'
import { PlannerError, requireProfile } from '@/lib/planner/service'
import { checkAi } from '@/lib/visibility/ai-check'
import { checkMaps, findPlaces, isMapsOn } from '@/lib/visibility/maps'
import type { AiResult, CheckView, KindView, MapsResult, Place, VisibilityData, WebsiteResult } from '@/lib/visibility/types'
import { checkWebsite } from '@/lib/visibility/website-check'

const DAY_MS = 24 * 60 * 60 * 1000
const RUN_TIMEOUT_MS = 5 * 60 * 1000 // a run older than this was cut off
const WEEK_DAYS = 7
const FREE_WAIT_DAYS = 30
const WEBSITE_CHECKS_PER_DAY = 10
const PLACE_SEARCHES_PER_DAY = 10
const TRIES_PER_DAY = 3 // of a paid check, counting the ones that failed
// ChatGPT and Maps checks cost money, and anyone can sign up
const PAID_CHECKS_PER_DAY = Number(process.env.VISIBILITY_CHECKS_PER_DAY) || 100 // everyone together

const costsMoney = (kind: VisibilityCheckKind) => kind === 'AI' || kind === 'MAPS'

// The day the next check is allowed, or null for now.
function nextTime(latest: Pick<VisibilityCheck, 'createdAt'> | null, paid: boolean): Date | null {
  if (!latest) return null
  const next = new Date(latest.createdAt.getTime() + (paid ? WEEK_DAYS : FREE_WAIT_DAYS) * DAY_MS)
  return next > new Date() ? next : null
}

// Counts this check against the limits. The lock stops several requests at once from slipping past them.
async function reserve(organizationId: string, kind: VisibilityCheckKind, target: string): Promise<string> {
  const paid = await ownsProduct(organizationId, 'search')
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('visibility-check'))`
    const mine = { organizationId, kind }
    const today = { createdAt: { gt: new Date(Date.now() - DAY_MS) } }
    const running = await tx.visibilityCheck.count({
      where: { ...mine, status: 'RUNNING', createdAt: { gt: new Date(Date.now() - RUN_TIMEOUT_MS) } },
    })
    if (running) throw new PlannerError('This check is already running. It will be ready in a minute.', 409)
    const tries = await tx.visibilityCheck.count({ where: { ...mine, ...today } })
    const allowed = kind === 'WEBSITE' ? WEBSITE_CHECKS_PER_DAY : kind === 'PLACE' ? PLACE_SEARCHES_PER_DAY : TRIES_PER_DAY
    if (tries >= allowed) throw new PlannerError('You have used this several times today. Please try again tomorrow.', 429)
    if (costsMoney(kind)) {
      const latest = await tx.visibilityCheck.findFirst({ where: { ...mine, status: 'DONE' }, orderBy: { createdAt: 'desc' } })
      if (nextTime(latest, paid)) {
        throw new PlannerError(paid ? 'You can run this once a week.' : 'You can run this once a month on the free plan.', 429)
      }
      const everyone = await tx.visibilityCheck.count({ where: { ...today, kind: { in: ['AI', 'MAPS'] } } })
      if (everyone >= PAID_CHECKS_PER_DAY) throw new PlannerError('Many people are running checks today. Please try again tomorrow.', 429)
    }
    return (await tx.visibilityCheck.create({ data: { ...mine, target }, select: { id: true } })).id
  })
}

async function run<T extends object>(organizationId: string, kind: VisibilityCheckKind, target: string, work: () => Promise<T>): Promise<T> {
  const id = await reserve(organizationId, kind, target)
  try {
    const result = await work()
    await prisma.visibilityCheck.update({ where: { id }, data: { status: 'DONE', result: result as Prisma.InputJsonValue } })
    return result
  } catch (err) {
    await prisma.visibilityCheck.update({ where: { id }, data: { status: 'FAILED' } })
    throw err
  }
}

export async function runWebsiteCheck(organizationId: string, url: string) {
  const profile = await prisma.businessProfile.findUnique({ where: { organizationId } })
  return run(organizationId, 'WEBSITE', url, () => checkWebsite(url, profile))
}

export async function runAiCheck(organizationId: string) {
  const profile = await requireProfile(organizationId)
  if (!profile.industry && profile.services.length === 0) {
    throw new PlannerError('Add your type of business or your services to your business details first.', 409)
  }
  return run(organizationId, 'AI', profile.name, () => checkAi(profile))
}

function requireMaps() {
  if (!isMapsOn()) throw new PlannerError('The Google Maps check is not set up yet.', 503)
}

export async function searchPlaces(organizationId: string, query: string): Promise<Place[]> {
  requireMaps()
  return (await run(organizationId, 'PLACE', query, async () => ({ places: await findPlaces(query) }))).places
}

// The place must be one we found for this workspace, so its position is never taken from the browser.
export async function runMapsCheck(organizationId: string, placeId: string, term: string) {
  requireMaps()
  const earlier = await prisma.visibilityCheck.findMany({
    where: { organizationId, kind: { in: ['PLACE', 'MAPS'] }, status: 'DONE' },
    orderBy: { createdAt: 'desc' },
    take: 20,
  })
  const known = earlier.flatMap((c) => {
    const r = c.result as unknown as { places?: Place[]; place?: Place }
    return r.places ?? (r.place ? [r.place] : [])
  })
  const place = known.find((p) => p.id === placeId)
  if (!place) throw new PlannerError('Please choose your business again.', 404)
  return run(organizationId, 'MAPS', term, () => checkMaps(place, term))
}

// ── What the pages show ──────────────────────────────────────────────

async function kindView<T>(organizationId: string, kind: VisibilityCheckKind, paid: boolean): Promise<KindView<T>> {
  const [done, running] = await Promise.all([
    prisma.visibilityCheck.findMany({ where: { organizationId, kind, status: 'DONE' }, orderBy: { createdAt: 'desc' }, take: 2 }),
    prisma.visibilityCheck.count({ where: { organizationId, kind, status: 'RUNNING', createdAt: { gt: new Date(Date.now() - RUN_TIMEOUT_MS) } } }),
  ])
  const view = (c: VisibilityCheck | undefined): CheckView<T> | null =>
    c ? { id: c.id, target: c.target, createdAt: c.createdAt.toISOString(), result: c.result as T } : null
  return {
    latest: view(done[0]),
    // Results for another website or search cannot be compared
    previous: done[1]?.target === done[0]?.target ? view(done[1]) : null,
    running: running > 0,
    nextAt: costsMoney(kind) ? nextTime(done[0] ?? null, paid)?.toISOString() ?? null : null,
  }
}

export async function getVisibility(organizationId: string, canRun: boolean): Promise<VisibilityData> {
  const paid = await ownsProduct(organizationId, 'search')
  const [profile, website, ai, maps] = await Promise.all([
    prisma.businessProfile.findUnique({ where: { organizationId }, select: { name: true, website: true, industry: true, area: true } }),
    kindView<WebsiteResult>(organizationId, 'WEBSITE', paid),
    kindView<AiResult>(organizationId, 'AI', paid),
    kindView<MapsResult>(organizationId, 'MAPS', paid),
  ])
  return { canRun, paid, weekly: areWeeklyChecksOn(), mapsOn: isMapsOn(), profile, website, ai, maps }
}

// ── Every week ───────────────────────────────────────────────────────

// Repeats the checks paying customers have already started once. Stops early, so a run never gets cut off.
export async function runWeeklyChecks(budgetMs: number): Promise<number> {
  const deadline = Date.now() + budgetMs
  const due = await prisma.visibilityCheck.groupBy({
    by: ['organizationId', 'kind'],
    where: { kind: { in: ['WEBSITE', 'AI', 'MAPS'] }, organization: ownsWhere('search') },
    _max: { createdAt: true },
    having: { createdAt: { _max: { lt: new Date(Date.now() - WEEK_DAYS * DAY_MS) } } },
    orderBy: { _max: { createdAt: 'asc' } },
    take: 50,
  })
  let finished = 0
  for (const { organizationId, kind } of due) {
    if (Date.now() > deadline) break
    try {
      if (kind === 'AI') {
        await runAiCheck(organizationId)
      } else {
        const last = await prisma.visibilityCheck.findFirst({ where: { organizationId, kind, status: 'DONE' }, orderBy: { createdAt: 'desc' } })
        if (!last) continue
        if (kind === 'WEBSITE') await runWebsiteCheck(organizationId, last.target)
        else if (isMapsOn()) await runMapsCheck(organizationId, (last.result as unknown as MapsResult).place.id, last.target)
        else continue
      }
      finished++
    } catch (err) {
      console.error(`Weekly ${kind} check failed for ${organizationId}:`, err)
    }
  }
  return finished
}
