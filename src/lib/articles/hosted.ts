import { cache } from 'react'
import { prisma } from '@/lib/prisma'

// The blog we host for customers without WordPress: /blogs/<business>/<article>

export const blogPath = (business: string, slug?: string | null) => `/blogs/${business}${slug ? `/${slug}` : ''}`

const visible = () => ({ status: 'PUBLISHED' as const, site: null, publishAt: { lte: new Date() } })

export const getHostedBlog = cache(async (business: string) => {
  const organization = await prisma.organization.findUnique({
    where: { slug: business },
    select: {
      id: true,
      name: true,
      businessProfile: { select: { name: true, website: true, description: true, primaryColor: true, logoId: true } },
      articles: {
        where: visible(),
        select: { slug: true, title: true, summary: true, imageId: true, imageAlt: true, publishAt: true },
        orderBy: { publishAt: 'desc' },
        take: 200,
      },
    },
  })
  // Nothing published means there is no blog, so nobody can look up which businesses have an account
  if (!organization?.businessProfile || organization.articles.length === 0) return null
  return { id: organization.id, ...organization.businessProfile, articles: organization.articles }
})

export const getHostedArticle = cache(async (organizationId: string, slug: string) =>
  prisma.article.findFirst({ where: { organizationId, slug, ...visible() } }),
)

export async function hostedAddresses() {
  const articles = await prisma.article.findMany({
    where: { ...visible(), organization: { businessProfile: { isNot: null } } },
    select: { slug: true, updatedAt: true, organization: { select: { slug: true } } },
    orderBy: { publishAt: 'desc' },
    take: 40_000,
  })
  return articles.map((a) => ({ path: blogPath(a.organization.slug, a.slug), updatedAt: a.updatedAt }))
}

export type HostedBlog = NonNullable<Awaited<ReturnType<typeof getHostedBlog>>>
