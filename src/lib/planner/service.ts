import { Prisma, type BusinessProfile } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { composePostText, validateForPlatform } from '@/lib/social/platforms'
import { planIdeas, readIdeas, writePosts, writePostsWithSlides, type BusinessDetails, type PlannedPost, type PostIdea, type PostTexts } from '@/lib/planner/ai'
import { CARD_LAYOUTS, type CardLayout, type CardSlide, type CardSpec } from '@/lib/planner/card'
import { pictureUrls } from '@/lib/planner/media'
import { isPlannerPlatform, PLANNER_LABELS, PLANNER_PLATFORMS, type PlannerPlatform } from '@/lib/planner/platforms'
import { carouselDays, localDay, movedTime, nextFreeDay, planDays, zonedTime } from '@/lib/planner/schedule'

export class PlannerError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message)
  }
}

const DAY_MS = 24 * 60 * 60 * 1000
const GENERATING_TIMEOUT_MS = 6 * 60 * 1000
// Each plan and each new idea is a paid AI request, and anyone can sign up
const MAX_PLANS_PER_DAY = 4
const MAX_SWAPS_PER_DAY = 40
const MIN_NEW_DAYS = 3
// Free accounts see the whole calendar once, with this many posts written
export const FREE_POSTS = 3

const EDITABLE = ['DRAFT', 'PENDING_APPROVAL', 'CHANGES_REQUESTED', 'REJECTED', 'SCHEDULED', 'FAILED'] as const
const UNAPPROVED = ['DRAFT', 'PENDING_APPROVAL', 'CHANGES_REQUESTED', 'REJECTED'] as const

export const planItemInclude = {
  post: {
    include: {
      targets: { include: { account: { select: { id: true, platform: true, displayName: true, status: true } } } },
    },
  },
} satisfies Prisma.PlanItemInclude
export type PlanItemWithPost = Prisma.PlanItemGetPayload<{ include: typeof planItemInclude }>

const platformsOf = (values: string[]): PlannerPlatform[] => values.filter(isPlannerPlatform)

// Paying unlocks the whole month, new ideas, connecting accounts and publishing.
export async function isPaid(organizationId: string): Promise<boolean> {
  const org = await prisma.organization.findUnique({ where: { id: organizationId }, select: { plan: true } })
  return !!org && org.plan !== 'FREE'
}

export async function requirePaid(organizationId: string, message: string) {
  if (!(await isPaid(organizationId))) throw new PlannerError(message, 402)
}

export async function requireProfile(organizationId: string): Promise<BusinessProfile> {
  const profile = await prisma.businessProfile.findUnique({ where: { organizationId } })
  if (!profile) throw new PlannerError('Tell us about your business first', 409)
  return profile
}

async function photoIds(organizationId: string): Promise<string[]> {
  const photos = await prisma.mediaAsset.findMany({
    where: { organizationId, kind: 'PHOTO' },
    select: { id: true },
    orderBy: { createdAt: 'desc' },
  })
  return photos.map((p) => p.id)
}

// Every second picture uses one of the customer's photos when there are any.
export function cardSpec(index: number, post: { headline: string; subline?: string | null }, photos: string[]): CardSpec {
  const base = { headline: post.headline, subline: post.subline || null }
  if (photos.length > 0 && index % 2 === 0) {
    return { ...base, layout: 'photo', photoId: photos[(index / 2) % photos.length] }
  }
  const plain: CardLayout[] = CARD_LAYOUTS.filter((l) => l !== 'photo')
  return { ...base, layout: plain[index % plain.length] }
}

const cardData = (organizationId: string, spec: CardSpec) => ({
  organizationId,
  kind: 'CARD' as const,
  mimeType: 'image/jpeg',
  spec: spec as unknown as Prisma.InputJsonValue,
})

const mainText = (platforms: string[], texts: PostTexts) =>
  platformsOf(platforms).map((p) => texts[p]).find((t) => !!t) || ''

// Days that already have a planned or published post.
async function takenDays(organizationId: string, timezone: string, opts: { approvedOnly: boolean; exceptPostId?: string }) {
  const posts = await prisma.socialPost.findMany({
    where: {
      organizationId,
      planItem: { isNot: null },
      scheduledAt: { gte: new Date(Date.now() - DAY_MS) },
      ...(opts.approvedOnly ? { status: { notIn: [...UNAPPROVED] } } : {}),
      ...(opts.exceptPostId ? { id: { not: opts.exceptPostId } } : {}),
    },
    select: { scheduledAt: true },
  })
  return posts.flatMap((p) => (p.scheduledAt ? [localDay(p.scheduledAt, timezone)] : []))
}

// Keeps upcoming posts at the clock time the owner sees after they change the time zone or usual time.
// A post whose new time has already passed goes to the next free day, so it is never sent at once.
export async function moveUpcomingPosts(tx: Prisma.TransactionClient, before: BusinessProfile, after: BusinessProfile) {
  if (before.timezone === after.timezone && before.postTime === after.postTime) return
  const now = new Date()
  const posts = await tx.socialPost.findMany({
    where: {
      organizationId: after.organizationId,
      planItem: { isNot: null },
      status: { in: [...EDITABLE] },
      scheduledAt: { gt: now },
    },
    select: { id: true, scheduledAt: true },
    orderBy: { scheduledAt: 'asc' },
  })
  const moved = posts.map((p) => ({ id: p.id, from: p.scheduledAt!, to: movedTime(p.scheduledAt!, before, after) }))
  const taken = moved.map((m) => localDay(m.to, after.timezone))
  for (const { id, from, to } of moved) {
    let scheduledAt = to
    if (to <= now) {
      const day = nextFreeDay({ now, timezone: after.timezone, taken })
      taken.push(day)
      scheduledAt = zonedTime(day, after.postTime, after.timezone)
    }
    await tx.socialPost.updateMany({
      where: { id, status: { in: [...EDITABLE] }, scheduledAt: from },
      data: { scheduledAt },
    })
  }
}

async function recentHeadlines(organizationId: string) {
  const items = await prisma.planItem.findMany({
    where: { plan: { organizationId } },
    select: { headline: true },
    orderBy: { post: { createdAt: 'desc' } },
    take: 40,
  })
  return items.map((i) => i.headline)
}

// Writes posts for the free days in the next 30. Approved posts stay; drafts are replaced
// only once the new ones are ready, so a failed run never empties the calendar.
// Topics without a post yet: what a free plan leaves for later, and any the AI could not write.
export const unwrittenIdeas = (ideas: PostIdea[], posts: { day: string }[]) =>
  ideas.filter((idea) => !posts.some((post) => post.day === idea.day))

export async function generatePlan(organizationId: string, userId: string) {
  const profile = await requireProfile(organizationId)
  const platforms = platformsOf(profile.platforms)
  if (platforms.length === 0) throw new PlannerError('Choose at least one social network')

  const paid = await isPaid(organizationId)
  const latest = await prisma.contentPlan.findFirst({
    where: { organizationId, status: 'READY' },
    orderBy: { createdAt: 'desc' },
  })
  if (!paid && latest) {
    throw new PlannerError('Your free plan is already made. Upgrade to get every post written and a new plan each month.', 402)
  }

  const now = new Date()
  const today = localDay(now, profile.timezone)
  // Someone who has just paid gets the topics they already saw, not a different month
  const savedIdeas = readIdeas(latest?.ideas).filter((i) => i.day > today)
  const days = planDays({
    now,
    timezone: profile.timezone,
    postsPerWeek: profile.postsPerWeek,
    taken: await takenDays(organizationId, profile.timezone, { approvedOnly: true }),
  })
  if (savedIdeas.length === 0 && days.length < MIN_NEW_DAYS) throw new PlannerError('Your next 30 days are already planned', 409)

  // Locks the organization so two clicks cannot start two plans
  const plan = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Organization" WHERE id = ${organizationId} FOR UPDATE`
    const recent = await tx.contentPlan.findMany({
      where: { organizationId, createdAt: { gte: new Date(now.getTime() - DAY_MS) } },
      select: { status: true, createdAt: true },
    })
    if (recent.some((p) => p.status === 'GENERATING' && now.getTime() - p.createdAt.getTime() < GENERATING_TIMEOUT_MS)) {
      throw new PlannerError('Your posts are already being written. This takes about a minute.', 409)
    }
    if (recent.length >= MAX_PLANS_PER_DAY) {
      throw new PlannerError('You have made several plans today. Please try again tomorrow.', 429)
    }
    return tx.contentPlan.create({ data: { organizationId } })
  })

  try {
    const [avoid, photos] = await Promise.all([recentHeadlines(organizationId), photoIds(organizationId)])
    const ideas = savedIdeas.length ? savedIdeas : await planIdeas(profile, days, avoid)
    const toWrite = paid ? ideas : ideas.slice(0, FREE_POSTS)
    const { posts, slides } = await writePostsWithSlides(profile, toWrite, platforms, paid ? carouselDays(toWrite) : [])
    if (ideas.length < days.length / 2 && !savedIdeas.length) throw new PlannerError('We could not write your posts just now. Please try again.', 502)
    if (posts.length === 0 || posts.length < toWrite.length / 2) throw new PlannerError('We could not write your posts just now. Please try again.', 502)

    await prisma.$transaction(
      async (tx) => {
        // Finishing a free plan adds to the posts already there; a new plan replaces the drafts
        const old = savedIdeas.length ? [] : await tx.planItem.findMany({
          where: { plan: { organizationId }, planId: { not: plan.id }, post: { status: { in: [...UNAPPROVED] } } },
          select: { postId: true, cardId: true },
        })
        await tx.socialPost.deleteMany({ where: { id: { in: old.map((o) => o.postId) } } })
        await tx.mediaAsset.deleteMany({
          where: { organizationId, kind: 'CARD', id: { in: old.flatMap((o) => (o.cardId ? [o.cardId] : [])) } },
        })
        for (let index = 0; index < posts.length; index++) {
          const post = posts[index]
          await createItem(tx, { organizationId, userId, planId: plan.id, profile, platforms, post, spec: { ...cardSpec(index, post, photos), slides: slides.get(post.day) ?? null } })
        }
        await tx.contentPlan.update({
          where: { id: plan.id },
          data: { status: 'READY', ideas: unwrittenIdeas(ideas, posts) as unknown as Prisma.InputJsonValue },
        })
      },
      { timeout: 60_000, maxWait: 10_000 },
    )
  } catch (err) {
    await prisma.contentPlan.update({ where: { id: plan.id }, data: { status: 'FAILED' } })
    throw err
  }
  await syncTargets(organizationId)
}

// Adds one post on the next free day, next to the ones already planned.
export async function addPost(organizationId: string, userId: string, idea: Omit<PostIdea, 'day'>): Promise<string> {
  const profile = await requireProfile(organizationId)
  const platforms = platformsOf(profile.platforms)
  const plan = await prisma.contentPlan.findFirst({ where: { organizationId, status: 'READY' }, orderBy: { createdAt: 'desc' }, select: { id: true } })
  if (!plan || platforms.length === 0) throw new PlannerError('Make your plan in the planner first', 409)
  const taken = await takenDays(organizationId, profile.timezone, { approvedOnly: false })
  const day = nextFreeDay({ now: new Date(), timezone: profile.timezone, taken })
  const [post] = await writePosts(profile, [{ ...idea, day }], platforms)
  if (!post) throw new PlannerError('We could not write the post just now. Please try again.', 502)
  const spec = cardSpec(Math.floor(Math.random() * 12), post, await photoIds(organizationId))
  await prisma.$transaction((tx) => createItem(tx, { organizationId, userId, planId: plan.id, profile, platforms, post, spec }))
  await syncTargets(organizationId)
  return day
}

export async function createItem(
  tx: Prisma.TransactionClient,
  o: {
    organizationId: string
    userId: string
    planId: string
    profile: BusinessDetails
    platforms: PlannerPlatform[]
    post: PlannedPost
    spec: CardSpec
  },
) {
  const card = await tx.mediaAsset.create({ data: cardData(o.organizationId, o.spec), select: { id: true } })
  await tx.socialPost.create({
    data: {
      organizationId: o.organizationId,
      createdById: o.userId,
      title: o.post.headline,
      content: mainText(o.platforms, o.post.texts),
      mediaUrls: pictureUrls(card.id, o.spec),
      aiGenerated: true,
      scheduledAt: zonedTime(o.post.day, o.profile.postTime, o.profile.timezone),
      events: { create: { action: 'CREATED', note: 'Social planner', userId: o.userId } },
      planItem: {
        create: {
          planId: o.planId,
          theme: o.post.theme,
          headline: o.post.headline,
          subline: o.post.subline || null,
          platforms: o.platforms,
          texts: o.post.texts,
          cardId: card.id,
        },
      },
    },
  })
}

// Which account each network posts to: the one the customer picked, or the only one there is.
// With several and no pick, none: connecting Facebook can bring in Pages they did not mean to use.
export function chooseAccounts<T extends { id: string; platform: string }>(accounts: T[], picked: string[]): Partial<Record<PlannerPlatform, T>> {
  const chosen: Partial<Record<PlannerPlatform, T>> = {}
  for (const platform of PLANNER_PLATFORMS) {
    const own = accounts.filter((a) => a.platform === platform)
    const account = own.find((a) => picked.includes(a.id)) ?? (own.length === 1 ? own[0] : undefined)
    if (account) chosen[platform] = account
  }
  return chosen
}

// Points every upcoming planned post at the chosen accounts. Safe to run at any time.
export async function syncTargets(organizationId: string) {
  const profile = await prisma.businessProfile.findUnique({ where: { organizationId } })
  if (!profile || !(await isPaid(organizationId))) return
  const accounts = await prisma.socialAccount.findMany({
    where: { organizationId },
    select: { id: true, platform: true },
    orderBy: { createdAt: 'asc' },
  })
  const chosen = chooseAccounts(accounts, profile.accountIds)
  const items = await prisma.planItem.findMany({
    where: { post: { organizationId, status: { in: [...UNAPPROVED, 'SCHEDULED'] }, scheduledAt: { gt: new Date() } } },
    include: { post: { select: { targets: { select: { id: true, accountId: true, contentOverride: true, status: true, attempts: true } } } } },
  })

  const removeIds: string[] = []
  const add: Prisma.SocialPostTargetCreateManyInput[] = []
  const rewrite: { id: string; text: string }[] = []
  for (const item of items) {
    const texts = item.texts as PostTexts
    const wanted = new Map(
      platformsOf(item.platforms).flatMap((p) => (chosen[p] ? [[chosen[p]!.id, texts[p] || ''] as const] : [])),
    )
    for (const target of item.post.targets) {
      const text = wanted.get(target.accountId)
      // Anything already tried belongs to the publisher
      if (target.status !== 'PENDING' || target.attempts > 0) wanted.delete(target.accountId)
      else if (text === undefined) removeIds.push(target.id)
      else {
        if (text !== target.contentOverride) rewrite.push({ id: target.id, text })
        wanted.delete(target.accountId)
      }
    }
    wanted.forEach((contentOverride, accountId) => add.push({ postId: item.postId, accountId, contentOverride }))
  }
  if (!removeIds.length && !add.length && !rewrite.length) return
  await prisma.$transaction([
    prisma.socialPostTarget.deleteMany({ where: { id: { in: removeIds } } }),
    ...rewrite.map((r) => prisma.socialPostTarget.update({ where: { id: r.id }, data: { contentOverride: r.text } })),
    prisma.socialPostTarget.createMany({ data: add, skipDuplicates: true }),
  ])
}

// Connecting an account must succeed even if the planner has a problem.
// Once a workspace stops paying, planned posts keep their place but no longer go out.
export async function stopPlannedPosts(organizationId: string) {
  await prisma.socialPostTarget.deleteMany({
    where: { status: 'PENDING', attempts: 0, post: { organizationId, planItem: { isNot: null }, status: { in: [...UNAPPROVED, 'SCHEDULED'] } } },
  })
}

export async function syncTargetsQuietly(organizationId: string) {
  try {
    await syncTargets(organizationId)
  } catch (err) {
    console.error('Planner: could not link posts to the connected account:', err)
  }
}

export async function getItem(organizationId: string, itemId: string): Promise<PlanItemWithPost> {
  const item = await prisma.planItem.findFirst({
    where: { id: itemId, plan: { organizationId } },
    include: planItemInclude,
  })
  if (!item) throw new PlannerError('Post not found', 404)
  return item
}

export function assertEditable(item: PlanItemWithPost) {
  if (!(EDITABLE as readonly string[]).includes(item.post.status)) {
    throw new PlannerError('This post is already going out, so it cannot be changed', 409)
  }
}

function textIssues(item: { platforms: string[]; texts: PostTexts; mediaUrls: string[] }): string[] {
  return platformsOf(item.platforms).flatMap((p) =>
    validateForPlatform(p, composePostText({ content: '', hashtags: [], linkUrl: null }, item.texts[p] || '', p), item.mediaUrls)
      .map((issue) => `${PLANNER_LABELS[p]}: ${issue}`),
  )
}

export interface ItemEdit {
  texts?: PostTexts
  headline?: string
  subline?: string | null
  layout?: CardLayout
  photoId?: string | null
  slides?: CardSlide[] | null // null goes back to one picture
  day?: string
  time?: string
}

// Any change puts the post back to "needs approval".
export async function editItem(organizationId: string, userId: string, itemId: string, edit: ItemEdit) {
  const item = await getItem(organizationId, itemId)
  assertEditable(item)
  const profile = await requireProfile(organizationId)

  const texts: PostTexts = { ...(item.texts as PostTexts) }
  for (const p of platformsOf(item.platforms)) if (edit.texts?.[p] !== undefined) texts[p] = edit.texts[p]!.trim()

  const card = item.cardId ? await prisma.mediaAsset.findFirst({ where: { id: item.cardId, organizationId } }) : null
  const before = (card?.spec ?? { layout: 'bold', headline: item.headline, subline: item.subline }) as unknown as CardSpec
  const spec: CardSpec = {
    layout: edit.layout ?? before.layout,
    headline: edit.headline ?? before.headline,
    subline: edit.subline !== undefined ? edit.subline : before.subline ?? null,
    photoId: edit.photoId !== undefined ? edit.photoId : before.photoId ?? null,
    slides: edit.slides !== undefined ? edit.slides : before.slides ?? null,
  }
  if (spec.photoId && !(await prisma.mediaAsset.count({ where: { id: spec.photoId, organizationId, kind: 'PHOTO' } }))) {
    throw new PlannerError('That photo was not found', 404)
  }
  if (spec.layout === 'photo' && !spec.photoId) throw new PlannerError('Choose a photo for this picture')
  const newPicture = !card || JSON.stringify(spec) !== JSON.stringify({
    layout: before.layout, headline: before.headline, subline: before.subline ?? null, photoId: before.photoId ?? null, slides: before.slides ?? null,
  })

  let scheduledAt = item.post.scheduledAt
  if (edit.day || edit.time) {
    const day = edit.day ?? localDay(scheduledAt ?? new Date(), profile.timezone)
    scheduledAt = zonedTime(day, edit.time ?? profile.postTime, profile.timezone)
    if (scheduledAt <= new Date()) throw new PlannerError('Choose a time in the future')
  }

  await prisma.$transaction(async (tx) => {
    // A new picture gets a new address, so nobody sees an old copy
    const cardId = newPicture
      ? (await tx.mediaAsset.create({ data: cardData(organizationId, spec), select: { id: true } })).id
      : item.cardId!
    const mediaUrls = pictureUrls(cardId, spec)
    const issues = textIssues({ platforms: item.platforms, texts, mediaUrls })
    if (issues.length) throw new PlannerError(issues.join('. '))

    const updated = await tx.socialPost.updateMany({
      where: { id: item.postId, status: { in: [...EDITABLE] } },
      data: {
        status: 'DRAFT',
        approvedAt: null,
        approvedById: null,
        submittedAt: null,
        title: spec.headline,
        content: mainText(item.platforms, texts),
        mediaUrls,
        scheduledAt,
      },
    })
    if (updated.count === 0) throw new PlannerError('This post is already going out, so it cannot be changed', 409)
    await tx.planItem.update({
      where: { id: item.id },
      data: { headline: spec.headline, subline: spec.subline || null, texts, cardId },
    })
    // Start again on every network; syncTargets links the accounts with the new text
    await tx.socialPostTarget.deleteMany({ where: { postId: item.postId } })
    if (newPicture && item.cardId) await tx.mediaAsset.deleteMany({ where: { id: item.cardId, organizationId, kind: 'CARD' } })
    await tx.socialPostEvent.create({ data: { postId: item.postId, userId, action: 'EDITED', note: 'Social planner' } })
  })
  await syncTargets(organizationId)
}

// Replaces one post with a different idea for the same day.
export async function swapItem(organizationId: string, userId: string, itemId: string) {
  await requirePaid(organizationId, 'New ideas are part of the paid plan. You can still edit this post yourself.')
  const item = await getItem(organizationId, itemId)
  assertEditable(item)
  const swaps = await prisma.socialPostEvent.count({
    where: { action: 'SWAPPED', createdAt: { gte: new Date(Date.now() - DAY_MS) }, post: { organizationId } },
  })
  if (swaps >= MAX_SWAPS_PER_DAY) throw new PlannerError('You have asked for a lot of new ideas today. Please try again tomorrow.', 429)

  const profile = await requireProfile(organizationId)
  const [avoid, photos] = await Promise.all([recentHeadlines(organizationId), photoIds(organizationId)])
  const ideas = await planIdeas(profile, [localDay(item.post.scheduledAt ?? new Date(), profile.timezone)], avoid)
  const card = item.cardId ? await prisma.mediaAsset.findFirst({ where: { id: item.cardId, organizationId }, select: { spec: true } }) : null
  const hadSlides = !!(card?.spec as unknown as CardSpec | null)?.slides?.length
  const { posts: [post], slides } = await writePostsWithSlides(
    profile, ideas, platformsOf(item.platforms), hadSlides ? ideas.map((i) => i.day) : [],
  )
  if (!post) throw new PlannerError('We could not write a new post just now. Please try again.', 502)

  const spec = cardSpec(Math.floor(Math.random() * 12), post, photos)
  await editItem(organizationId, userId, itemId, {
    texts: post.texts,
    headline: spec.headline,
    subline: spec.subline,
    layout: spec.layout,
    photoId: spec.photoId ?? null,
    slides: slides.get(post.day) ?? null,
  })
  await prisma.$transaction([
    prisma.planItem.update({ where: { id: itemId }, data: { theme: post.theme } }),
    prisma.socialPostEvent.create({ data: { postId: item.postId, userId, action: 'SWAPPED' } }),
  ])
}

export async function deleteItem(organizationId: string, itemId: string) {
  const item = await getItem(organizationId, itemId)
  assertEditable(item)
  await prisma.$transaction([
    prisma.socialPost.deleteMany({ where: { id: item.postId, status: { in: [...EDITABLE] } } }),
    prisma.mediaAsset.deleteMany({ where: { id: item.cardId ?? '', organizationId, kind: 'CARD' } }),
  ])
}

// Approves posts whether or not an account is connected yet. A post whose day has passed moves to the next free day.
export async function approveItems(organizationId: string, userId: string, itemIds: string[] | 'all') {
  const profile = await requireProfile(organizationId)
  await syncTargets(organizationId)
  const items = await prisma.planItem.findMany({
    where: {
      plan: { organizationId },
      ...(itemIds === 'all' ? {} : { id: { in: itemIds } }),
      post: { status: { in: [...UNAPPROVED] } },
    },
    include: planItemInclude,
    orderBy: { post: { scheduledAt: 'asc' } },
  })
  if (items.length === 0) throw new PlannerError('There is nothing left to approve', 409)

  const taken = await takenDays(organizationId, profile.timezone, { approvedOnly: false })
  const now = new Date()
  let approved = 0
  let moved = 0
  const problems: string[] = []
  for (const item of items) {
    const issues = textIssues({ platforms: item.platforms, texts: item.texts as PostTexts, mediaUrls: item.post.mediaUrls })
    if (issues.length) {
      problems.push(`"${item.headline}": ${issues.join('. ')}`)
      continue
    }
    let scheduledAt = item.post.scheduledAt
    if (!scheduledAt || scheduledAt <= now) {
      const day = nextFreeDay({ now, timezone: profile.timezone, taken })
      taken.push(day)
      scheduledAt = zonedTime(day, profile.postTime, profile.timezone)
      moved++
    }
    const result = await prisma.socialPost.updateMany({
      // The version check stops an approval from covering words the owner has not seen
      where: { id: item.postId, status: { in: [...UNAPPROVED] }, updatedAt: item.post.updatedAt },
      data: { status: 'SCHEDULED', scheduledAt, approvedAt: now, approvedById: userId, submittedAt: now, reviewNote: null },
    })
    if (result.count === 0) continue
    approved++
    await prisma.socialPostEvent.create({ data: { postId: item.postId, userId, action: 'APPROVED', note: 'Social planner' } })
  }
  if (moved > 0) await syncTargets(organizationId)
  return { approved, moved, problems }
}
