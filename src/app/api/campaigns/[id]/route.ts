import { NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { getRequiredSession, handleAuthError } from '@/lib/auth-helpers'
import { campaignSchema, CampaignError, updateDraft } from '@/lib/campaigns'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

// PUT /api/campaigns/[id] - Save a draft, or send it with sendNow
export async function PUT(request: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  try {
    const session = await getRequiredSession('crm')
    const user = session.user as any
    const input = campaignSchema.parse(await request.json())
    return NextResponse.json(await updateDraft(params.id, user.organizationId, user.id, input))
  } catch (error) {
    try { return handleAuthError(error) } catch {}
    if (error instanceof CampaignError) return NextResponse.json({ error: error.message }, { status: error.status })
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 })
    }
    console.error('Error updating campaign:', error)
    return NextResponse.json({ error: 'Failed to update campaign' }, { status: 500 })
  }
}

// DELETE /api/campaigns/[id] - Delete a draft. Sent campaigns stay, because they hold the results.
export async function DELETE(_request: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  try {
    const session = await getRequiredSession('crm')
    const { count } = await prisma.campaign.deleteMany({
      where: { id: params.id, organizationId: (session.user as any).organizationId, status: 'DRAFT' },
    })
    if (count === 0) return NextResponse.json({ error: 'Draft not found' }, { status: 404 })
    return NextResponse.json({ message: 'Draft deleted' })
  } catch (error) {
    try { return handleAuthError(error) } catch {}
    console.error('Error deleting campaign:', error)
    return NextResponse.json({ error: 'Failed to delete campaign' }, { status: 500 })
  }
}
