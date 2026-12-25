import sharp from 'sharp'
import type { BusinessProfile, MediaAsset } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { APP_URL } from '@/lib/social/oauth'
import { drawCard, type CardSpec } from '@/lib/planner/card'

export const MAX_PHOTOS = 30
const INPUT = { limitInputPixels: 50_000_000, failOn: 'error' as const }

// Social networks download pictures from this public address, so it must not need a sign-in.
// A post people swipe through has more pictures at ID-2.jpg, ID-3.jpg and so on.
export const mediaUrl = (name: string) => `${APP_URL}/api/media/${name}.jpg`
export const pictureUrls = (id: string, spec: CardSpec) =>
  [id, ...(spec.slides ?? []).map((_, i) => `${id}-${i + 2}`)].map(mediaUrl)

// Re-encoding also strips hidden details such as where a photo was taken.
export async function savePhoto(organizationId: string, input: Buffer) {
  const data = await sharp(input, INPUT)
    .rotate()
    .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: 82 })
    .toBuffer()
  return prisma.mediaAsset.create({
    data: { organizationId, kind: 'PHOTO', mimeType: 'image/jpeg', data },
    select: { id: true },
  })
}

export async function cleanLogo(input: Buffer): Promise<Buffer> {
  const data = await sharp(input, { ...INPUT, density: 300 })
    .trim() // empty edges would make the logo tiny
    .resize(600, 240, { fit: 'inside', withoutEnlargement: true })
    .png()
    .toBuffer()
  const { width = 0, height = 0 } = await sharp(data).metadata()
  if (width < 32 || height < 32) throw new Error('Logo is too small')
  return data
}

export async function saveLogo(organizationId: string, input: Buffer) {
  const data = await cleanLogo(input)
  return prisma.mediaAsset.create({
    data: { organizationId, kind: 'LOGO', mimeType: 'image/png', data },
    select: { id: true },
  })
}

async function assetBytes(organizationId: string, id: string | null | undefined): Promise<Buffer | null> {
  if (!id) return null
  const asset = await prisma.mediaAsset.findFirst({ where: { id, organizationId }, select: { data: true } })
  return asset?.data ? Buffer.from(asset.data) : null
}

async function drawAsset(asset: MediaAsset, profile: BusinessProfile, page: number): Promise<Buffer> {
  const spec = asset.spec as unknown as CardSpec
  const [logo, photo] = await Promise.all([
    assetBytes(asset.organizationId, profile.logoId),
    assetBytes(asset.organizationId, spec.photoId),
  ])
  return drawCard(spec, {
    name: profile.name,
    website: profile.website,
    primaryColor: profile.primaryColor,
    accentColor: profile.accentColor,
    logo,
    photo,
  }, page)
}

export async function getMedia(name: string): Promise<{ data: Buffer; mimeType: string } | null> {
  const [id, number] = name.split('-')
  const page = number ? Number(number) - 1 : 0
  const asset = await prisma.mediaAsset.findUnique({ where: { id } })
  if (!asset) return null
  if (page === 0 && asset.data) return { data: Buffer.from(asset.data), mimeType: asset.mimeType }

  const profile = await prisma.businessProfile.findUnique({ where: { organizationId: asset.organizationId } })
  if (asset.kind !== 'CARD' || !profile) return null
  if (page > 0) {
    if (!(asset.spec as unknown as CardSpec).slides?.[page - 1]) return null
    return { data: await drawAsset(asset, profile, page), mimeType: asset.mimeType }
  }
  const data = await drawAsset(asset, profile, 0)
  await prisma.mediaAsset.updateMany({ where: { id }, data: { data } })
  return { data, mimeType: asset.mimeType }
}

// After a change of logo, name or colours, pictures of posts that are not out yet are drawn again.
export async function redrawUnpublishedCards(organizationId: string) {
  const items = await prisma.planItem.findMany({
    where: {
      cardId: { not: null },
      post: { organizationId, status: { notIn: ['PUBLISHING', 'PUBLISHED', 'PARTIALLY_PUBLISHED'] } },
    },
    select: { cardId: true },
  })
  await prisma.mediaAsset.updateMany({
    where: { organizationId, kind: 'CARD', id: { in: items.flatMap((i) => (i.cardId ? [i.cardId] : [])) } },
    data: { data: null },
  })
}
