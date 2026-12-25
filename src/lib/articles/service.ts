import { randomUUID } from 'crypto'
import { Prisma, type Article } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { drawPicture, suggestArticles, widePicture, writeArticle, type GoogleSearch } from '@/lib/articles/ai'
import { markdownToHtml } from '@/lib/articles/markdown'
import { createDraft, isGone, isRefused, loginOf, updatePost, uploadImage, type WordPressLogin } from '@/lib/articles/wordpress'
import { dateRanges, getAccessToken, listSites, searchAnalytics } from '@/lib/gsc'
import { getMedia } from '@/lib/planner/media'
import { zonedTime } from '@/lib/planner/schedule'
import { ownsProduct } from '@/lib/access'
import { PlannerError, requireProfile } from '@/lib/planner/service'
import { generateSlug } from '@/lib/utils'

const DAY_MS = 24 * 60 * 60 * 1000
const BUSY_MS = 6 * 60 * 1000
const IDEAS_AT_ONCE = 8
// Ideas, articles and pictures are paid AI requests, and anyone can sign up
const MAX_IDEAS_PER_DAY = 40
const MAX_ARTICLES_PER_DAY = 5
export const MAX_PICTURES = 5
export const FREE_ARTICLES = 1

const UPGRADE = 'More articles and publishing are part of "Get found on Google". See More tools.'

export const isBusy = (a: Pick<Article, 'startedAt'>) => !!a.startedAt && Date.now() - a.startedAt.getTime() < BUSY_MS

export async function requireArticle(organizationId: string, id: string): Promise<Article> {
  const article = await prisma.article.findFirst({ where: { id, organizationId, status: { not: 'REMOVED' } } })
  if (!article) throw new PlannerError('Article not found', 404)
  return article
}

const lockOrganization = (tx: Prisma.TransactionClient, organizationId: string) =>
  tx.$queryRaw`SELECT id FROM "Organization" WHERE id = ${organizationId} FOR UPDATE`

// ── Ideas ────────────────────────────────────────────────────────────

const hostOf = (url: string) => {
  try { return new URL(url.replace(/^sc-domain:/, 'https://')).hostname.replace(/^www\./, '') } catch { return '' }
}

// Searches the website already shows up for, when the customer connected Search Console.
async function googleSearches(organizationId: string, website: string | null): Promise<GoogleSearch[]> {
  if (!website) return []
  try {
    const token = await getAccessToken(organizationId)
    const site = (await listSites(token)).find((s) => hostOf(s.siteUrl) === hostOf(website))
    if (!site) return []
    const rows = await searchAnalytics(token, site.siteUrl, { ...dateRanges(90).current, dimensions: ['query'], rowLimit: 250 })
    return rows
      .filter((r) => r.keys?.[0] && r.position > 5)
      .sort((a, b) => b.impressions - a.impressions)
      .slice(0, 20)
      .map((r) => ({ query: r.keys![0], shown: r.impressions, position: r.position }))
  } catch {
    return [] // not connected, or not answering; ideas work without it
  }
}

export async function addIdeas(organizationId: string) {
  const profile = await requireProfile(organizationId)
  const [earlier, today, paid] = await Promise.all([
    prisma.article.findMany({ where: { organizationId }, select: { title: true }, orderBy: { createdAt: 'desc' }, take: 60 }),
    prisma.article.count({ where: { organizationId, createdAt: { gte: new Date(Date.now() - DAY_MS) } } }),
    ownsProduct(organizationId, 'search'),
  ])
  if (!paid && earlier.length > 0) throw new PlannerError('More ideas are part of "Get found on Google". See More tools.', 402)
  if (today >= MAX_IDEAS_PER_DAY) throw new PlannerError('You have had many ideas today. Please try again tomorrow.', 429)
  const ideas = await suggestArticles(profile, IDEAS_AT_ONCE, earlier.map((a) => a.title), await googleSearches(organizationId, profile.website))
  if (ideas.length === 0) throw new PlannerError('We could not find ideas just now. Please try again.', 502)
  // Two open tabs must not double the list
  await prisma.$transaction(async (tx) => {
    await lockOrganization(tx, organizationId)
    if ((await tx.article.count({ where: { organizationId } })) > earlier.length && !paid) return
    await tx.article.createMany({ data: ideas.map((i) => ({ ...i, organizationId })) })
  })
}

export async function addOwnIdea(organizationId: string, title: string) {
  await requireProfile(organizationId)
  const today = await prisma.article.count({ where: { organizationId, createdAt: { gte: new Date(Date.now() - DAY_MS) } } })
  if (today >= MAX_IDEAS_PER_DAY + IDEAS_AT_ONCE) throw new PlannerError('You have added many ideas today. Please try again tomorrow.', 429)
  return prisma.article.create({ data: { organizationId, title, keyword: title, summary: '' }, select: { id: true } })
}

// ── Writing ──────────────────────────────────────────────────────────

async function freeSlug(organizationId: string, title: string, exceptId: string): Promise<string> {
  // A title without Latin letters gives no usable address
  const base = generateSlug(title.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')).slice(0, 70).replace(/-+$/, '') || 'article'
  const taken = new Set(
    (await prisma.article.findMany({ where: { organizationId, id: { not: exceptId }, slug: { startsWith: base } }, select: { slug: true } })).map((a) => a.slug),
  )
  let slug = base
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`
  return slug
}

export async function writeIdea(organizationId: string, id: string) {
  const profile = await requireProfile(organizationId)
  const paid = await ownsProduct(organizationId, 'search')
  const startedAt = new Date()
  const idea = await prisma.$transaction(async (tx) => {
    // Locked, so clicking two ideas at once cannot pass the limits
    await lockOrganization(tx, organizationId)
    const article = await tx.article.findFirst({ where: { id, organizationId, status: 'IDEA' } })
    if (!article) throw new PlannerError('This article is already written', 409)
    if (isBusy(article)) throw new PlannerError('This article is already being written.', 409)
    const writing = { status: 'IDEA' as const, startedAt: { gte: new Date(startedAt.getTime() - BUSY_MS) } }
    const used = (since?: Date) =>
      tx.article.count({ where: { organizationId, OR: [{ writtenAt: since ? { gte: since } : { not: null } }, writing] } })
    if (!paid && (await used()) >= FREE_ARTICLES) throw new PlannerError(UPGRADE, 402)
    if ((await used(new Date(startedAt.getTime() - DAY_MS))) >= MAX_ARTICLES_PER_DAY) {
      throw new PlannerError(`You can have ${MAX_ARTICLES_PER_DAY} articles written a day. Please try again tomorrow.`, 429)
    }
    return tx.article.update({ where: { id }, data: { startedAt } })
  })

  try {
    const written = await writeArticle(profile, idea)
    if (!written) throw new PlannerError('We could not write this article just now. Please try again.', 502)
    const imageId = await makePicture(organizationId, profile, written.scene || idea.title, written.title)
    const { title, summary, body, alt } = written
    await prisma.article.updateMany({
      where: { id, startedAt },
      data: {
        status: 'DRAFT', title, summary, body, imageId: imageId.id, imageAlt: imageId.drawn ? alt || title : title,
        pictures: 1, slug: await freeSlug(organizationId, title, id), writtenAt: new Date(), startedAt: null,
      },
    })
  } catch (err) {
    await prisma.article.updateMany({ where: { id, startedAt }, data: { startedAt: null } })
    throw err
  }
}

// ── Pictures ─────────────────────────────────────────────────────────
// Every article has its own copy, so removing a photo from the planner leaves no gap in an article.

const savePicture = (organizationId: string, data: Buffer) =>
  prisma.mediaAsset.create({ data: { organizationId, kind: 'CARD', mimeType: 'image/jpeg', data }, select: { id: true } })

// An AI picture, or the title on the business's own colours when the AI cannot make one.
async function makePicture(organizationId: string, profile: Parameters<typeof drawPicture>[0], scene: string, title: string) {
  try {
    return { ...(await savePicture(organizationId, await drawPicture(profile, scene))), drawn: true }
  } catch (err) {
    console.error('Articles: the AI picture failed, using a title picture:', err)
    const spec = { layout: 'bold', headline: title, wide: true }
    return { ...(await prisma.mediaAsset.create({ data: { organizationId, kind: 'CARD', mimeType: 'image/jpeg', spec }, select: { id: true } })), drawn: false }
  }
}

export async function changePicture(organizationId: string, id: string, photoId: string | null) {
  const article = await requireArticle(organizationId, id)
  if (article.status !== 'DRAFT') throw new PlannerError('Take the article down first to change its picture', 409)
  let picture: { id: string }
  let imageAlt = article.title
  if (photoId) {
    const photo = await prisma.mediaAsset.findFirst({ where: { id: photoId, organizationId, kind: 'PHOTO' }, select: { data: true } })
    if (!photo?.data) throw new PlannerError('Photo not found', 404)
    picture = await savePicture(organizationId, await widePicture(Buffer.from(photo.data)))
  } else {
    const { count } = await prisma.article.updateMany({ where: { id, pictures: { lt: MAX_PICTURES } }, data: { pictures: { increment: 1 } } })
    if (count === 0) throw new PlannerError('You have tried several pictures for this article. Use one of your own photos instead.', 429)
    const profile = await requireProfile(organizationId)
    try {
      picture = await savePicture(organizationId, await drawPicture(profile, `The article is called "${article.title}". Show something different from the obvious picture.`))
    } catch (err) {
      console.error('Articles: a new picture failed:', err)
      throw new PlannerError('We could not make a picture just now. Please try again, or use a photo.', 502)
    }
    imageAlt = `Illustration for ${article.title}`
  }
  await prisma.$transaction([
    prisma.article.update({ where: { id }, data: { imageId: picture.id, imageAlt, externalImageId: null } }),
    prisma.mediaAsset.deleteMany({ where: { id: article.imageId ?? '', organizationId, kind: 'CARD' } }),
  ])
}

// ── Publishing ───────────────────────────────────────────────────────

export const wordPressAccounts = (organizationId: string) =>
  prisma.socialAccount.findMany({ where: { organizationId, platform: 'WORDPRESS', status: 'CONNECTED' }, orderBy: { createdAt: 'asc' } })

async function onWordPress<T>(organizationId: string, site: string, run: (login: WordPressLogin) => Promise<T>): Promise<T> {
  const account = await prisma.socialAccount.findUnique({
    where: { organizationId_platform_externalId: { organizationId, platform: 'WORDPRESS', externalId: site } },
  })
  if (!account) throw new PlannerError('Connect your WordPress site first', 409)
  try {
    return await run(loginOf(account))
  } catch (err) {
    // The page then offers to connect it again
    if (isRefused(err)) await prisma.socialAccount.update({ where: { id: account.id }, data: { status: 'EXPIRED' } })
    throw err
  }
}

// One change at a time, so a double click cannot publish twice.
async function whileBusy<T>(article: Article, run: () => Promise<T>): Promise<T> {
  const startedAt = new Date()
  const { count } = await prisma.article.updateMany({
    where: { id: article.id, status: article.status, OR: [{ startedAt: null }, { startedAt: { lt: new Date(Date.now() - BUSY_MS) } }] },
    data: { startedAt },
  })
  if (count === 0) throw new PlannerError('We are still working on this article. Please wait a moment.', 409)
  try {
    return await run()
  } finally {
    await prisma.article.updateMany({ where: { id: article.id, startedAt }, data: { startedAt: null } })
  }
}

const gmt = (date: Date) => date.toISOString().slice(0, 19)

const contentOf = (a: Article) => ({ title: a.title, content: markdownToHtml(a.body || ''), excerpt: a.summary })

async function sendToWordPress(login: WordPressLogin, article: Article, site: string, publishAt: Date, later: boolean): Promise<{ warning: string | null }> {
  const { id } = article
  if (article.site !== site) {
    article = await prisma.article.update({ where: { id }, data: { site, url: null, externalId: null, externalImageId: null } })
  }
  let postId = article.externalId
  const newDraft = async () => {
    postId = await createDraft(login, article.title)
    await prisma.article.update({ where: { id }, data: { externalId: postId } })
  }
  if (!postId) await newDraft()

  let warning: string | null = null
  let mediaId = article.externalImageId
  const image = !mediaId && article.imageId ? await getMedia(article.imageId) : null
  if (image) {
    try {
      mediaId = await uploadImage(login, { ...image, name: article.slug || randomUUID(), alt: article.imageAlt || '' })
      await prisma.article.update({ where: { id }, data: { externalImageId: mediaId } })
    } catch (err) {
      console.error('Articles: WordPress did not take the picture:', err)
      warning = 'The article is on your site, but WordPress did not accept the picture. You can add one there.'
    }
  }
  const post = {
    ...contentOf(article),
    slug: article.slug || undefined,
    ...(mediaId ? { featured_media: mediaId } : {}),
    // WordPress keeps the date itself, so it publishes on time without us
    status: later ? ('future' as const) : ('publish' as const),
    date_gmt: gmt(publishAt),
  }
  let url: string | null
  try {
    url = await updatePost(login, postId!, post)
  } catch (err) {
    if (!isGone(err)) throw err
    // The customer deleted the earlier post in WordPress
    await newDraft()
    url = await updatePost(login, postId!, post)
  }
  await prisma.article.update({ where: { id }, data: { status: 'PUBLISHED', publishAt, url } })
  return { warning }
}

export interface PublishOptions {
  site: string | null // a connected WordPress address, or null for the blog hosted here
  when: { day: string; time: string } | null // null = now
}

export async function publishArticle(organizationId: string, id: string, { site, when }: PublishOptions): Promise<{ warning: string | null }> {
  if (!(await ownsProduct(organizationId, 'search'))) throw new PlannerError(UPGRADE, 402)
  const article = await requireArticle(organizationId, id)
  if (article.status !== 'DRAFT' || !article.body) throw new PlannerError('This article is already published', 409)
  const { timezone } = await requireProfile(organizationId)
  const now = new Date()
  const publishAt = when ? zonedTime(when.day, when.time, timezone) : now
  if (when && publishAt.getTime() < now.getTime() + 60_000) throw new PlannerError('Choose a time that is still to come', 400)

  return whileBusy(article, async () => {
    if (!site) {
      await prisma.article.update({ where: { id }, data: { status: 'PUBLISHED', publishAt, site: null, url: null, externalId: null, externalImageId: null } })
      return { warning: null }
    }
    return onWordPress(organizationId, site, (login) => sendToWordPress(login, article, site, publishAt, !!when))
  })
}

export interface ArticleEdit { title?: string; summary?: string; body?: string }

export async function editArticle(organizationId: string, id: string, edit: ArticleEdit) {
  const article = await requireArticle(organizationId, id)
  if (article.status === 'IDEA') throw new PlannerError('This article is not written yet', 409)
  await whileBusy(article, async () => {
    const saved = await prisma.article.update({
      where: { id },
      data: {
        ...edit,
        // Once it was published, its address stays the same
        ...(edit.title && edit.title !== article.title && !article.publishAt ? { slug: await freeSlug(organizationId, edit.title, id) } : {}),
      },
    })
    if (article.status !== 'PUBLISHED' || !article.site || !article.externalId) return
    try {
      const { externalId } = article
      const url = await onWordPress(organizationId, article.site, (login) => updatePost(login, externalId, contentOf(saved)))
      await prisma.article.update({ where: { id }, data: { url } })
    } catch (err) {
      if (isGone(err)) await prisma.article.update({ where: { id }, data: { status: 'DRAFT' } })
      if (err instanceof PlannerError) throw new PlannerError(`Your changes are saved here, but not on your website. ${err.message}`, err.status)
      throw err
    }
  })
}

// Back to a draft: off the website, but not lost.
export async function takeDown(organizationId: string, id: string) {
  const article = await requireArticle(organizationId, id)
  if (article.status !== 'PUBLISHED') throw new PlannerError('This article is not published', 409)
  await whileBusy(article, async () => {
    const { site, externalId } = article
    if (site && externalId) {
      try {
        await onWordPress(organizationId, site, (login) => updatePost(login, externalId, { status: 'draft' }))
      } catch (err) {
        if (!isGone(err)) throw err
      }
    }
    await prisma.article.update({ where: { id }, data: { status: 'DRAFT', url: null } })
  })
}

export async function removeArticle(organizationId: string, id: string) {
  const article = await requireArticle(organizationId, id)
  if (article.status === 'PUBLISHED') throw new PlannerError('Take the article down first', 409)
  await whileBusy(article, async () => {
    await prisma.article.update({ where: { id }, data: { status: 'REMOVED', slug: null, imageId: null } })
    if (article.imageId) await prisma.mediaAsset.deleteMany({ where: { id: article.imageId, organizationId, kind: 'CARD' } })
  })
}
