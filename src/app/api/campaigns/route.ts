import { NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { getRequiredSession, handleAuthError } from '@/lib/auth-helpers'
import { campaignSchema, CampaignError, createCampaign } from '@/lib/campaigns'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

// GET /api/campaigns - List campaigns
export async function GET() {
  try {
    const session = await getRequiredSession('crm')
    const orgId = (session.user as any).organizationId

    const campaigns = await prisma.campaign.findMany({
      where: { organizationId: orgId },
      orderBy: { createdAt: 'desc' },
      include: {
        emails: {
          where: { sentAt: { not: null } },
          select: { openedAt: true, clickedAt: true, repliedAt: true },
        },
      },
    })

    const data = campaigns.map(({ emails, ...campaign }) => ({
      ...campaign,
      totalSent: emails.length,
      totalOpened: emails.filter((e) => e.openedAt).length,
      totalClicked: emails.filter((e) => e.clickedAt).length,
      totalReplied: emails.filter((e) => e.repliedAt).length,
    }))

    return NextResponse.json({ data })
  } catch (error) {
    try { return handleAuthError(error) } catch {}
    console.error('Error fetching campaigns:', error)
    return NextResponse.json({ error: 'Failed to fetch campaigns' }, { status: 500 })
  }
}

// POST /api/campaigns - Create and optionally send a campaign
export async function POST(request: Request) {
  try {
    const session = await getRequiredSession('crm')
    const user = session.user as any
    const input = campaignSchema.parse(await request.json())
    const { campaign, message } = await createCampaign(user.organizationId, user.id, input)
    return NextResponse.json({ data: campaign, message }, { status: 201 })
  } catch (error) {
    try { return handleAuthError(error) } catch {}
    if (error instanceof CampaignError) return NextResponse.json({ error: error.message }, { status: error.status })
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 })
    }
    console.error('Error creating campaign:', error)
    return NextResponse.json({ error: 'Failed to create campaign' }, { status: 500 })
  }
}
