import { NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { getRequiredSession, handleAuthError } from '@/lib/auth-helpers'
import { ALL_LEAD_STATUSES, applyOutreachRules, DUPLICATE_LEAD_MESSAGE, parseDateInput } from '@/lib/lead-outreach'
import { startTriggeredSequences } from '@/lib/sequence-triggers'

export const dynamic = 'force-dynamic'

const updateLeadSchema = z.object({
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  email: z.string().email().optional(),
  company: z.string().optional(),
  jobTitle: z.string().optional(),
  phone: z.string().optional(),
  linkedinUrl: z.string().url().optional().nullable(),
  website: z.string().url().optional().nullable(),
  sourceUrl: z.string().url().optional().nullable(),
  location: z.string().optional(),
  industry: z.string().optional(),
  companySize: z.string().optional(),
  seniority: z.string().optional(),
  status: z.enum(ALL_LEAD_STATUSES).optional(),
  score: z.number().min(0).max(100).optional(),
  stage: z.enum(['AWARENESS', 'INTEREST', 'CONSIDERATION', 'INTENT', 'EVALUATION', 'PURCHASE']).optional(),
  source: z.enum(['MANUAL', 'LINKEDIN', 'WEBSITE_FORM', 'EMAIL_CAMPAIGN', 'REFERRAL', 'COLD_OUTREACH', 'INBOUND', 'EVENT', 'API']).optional(),
  tags: z.array(z.string()).optional(),
  customFields: z.record(z.string(), z.any()).optional(),
  assignedToId: z.string().optional().nullable(),
  doNotContact: z.boolean().optional(),
  replied: z.boolean().optional(),
  callBooked: z.boolean().optional(),
  linkSent: z.boolean().optional(),
  nextFollowUp: z.string().nullable().optional(),
  lastContactedAt: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
})

// GET /api/leads/[id]
export async function GET(request: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  try {
    const session = await getRequiredSession('crm')
    const orgId = (session.user as any).organizationId

    const lead = await prisma.lead.findFirst({
      where: { id: params.id, organizationId: orgId },
      include: {
        assignedTo: { select: { id: true, name: true, email: true } },
        activities: { orderBy: { createdAt: 'desc' }, take: 20 },
      },
    })

    if (!lead) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 })
    }

    return NextResponse.json({ data: lead })
  } catch (error) {
    try { return handleAuthError(error) } catch {}
    console.error('Error fetching lead:', error)
    return NextResponse.json({ error: 'Failed to fetch lead' }, { status: 500 })
  }
}

// PUT /api/leads/[id]
export async function PUT(request: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  try {
    const session = await getRequiredSession('crm')
    const orgId = (session.user as any).organizationId
    const userId = (session.user as any).id

    const existing = await prisma.lead.findFirst({
      where: { id: params.id, organizationId: orgId },
    })
    if (!existing) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 })
    }

    const body = await request.json()
    const validatedData = updateLeadSchema.parse(body)

    if (validatedData.email) {
      const same = await prisma.lead.findFirst({
        where: { email: { equals: validatedData.email, mode: 'insensitive' }, organizationId: orgId, id: { not: existing.id } },
        select: { id: true },
      })
      if (same) return NextResponse.json({ error: DUPLICATE_LEAD_MESSAGE }, { status: 409 })
    }

    const { nextFollowUp, lastContactedAt, ...rest } = validatedData
    const data = applyOutreachRules(existing, {
      ...rest,
      ...(nextFollowUp !== undefined ? { nextFollowUp: parseDateInput(nextFollowUp) } : {}),
      ...(lastContactedAt !== undefined ? { lastContactedAt: parseDateInput(lastContactedAt) } : {}),
    })

    const lead = await prisma.lead.update({
      where: { id: params.id },
      data,
    })

    // Log status change
    if (data.status && data.status !== existing.status) {
      await prisma.activity.create({
        data: {
          type: 'STATUS_CHANGED',
          title: `Status changed to ${data.status}`,
          description: `Status changed from ${existing.status} to ${data.status}`,
          leadId: lead.id,
          userId,
        },
      })
    }

    await startTriggeredSequences(orgId, lead.id, { type: 'LEAD_CHANGED', before: existing, after: lead })

    return NextResponse.json({ data: lead })
  } catch (error) {
    try { return handleAuthError(error) } catch {}
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Validation error', details: error.issues }, { status: 400 })
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return NextResponse.json({ error: DUPLICATE_LEAD_MESSAGE }, { status: 409 })
    }
    console.error('Error updating lead:', error)
    return NextResponse.json({ error: 'Failed to update lead' }, { status: 500 })
  }
}

// DELETE /api/leads/[id]
export async function DELETE(request: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  try {
    const session = await getRequiredSession('crm')
    const orgId = (session.user as any).organizationId

    const existing = await prisma.lead.findFirst({
      where: { id: params.id, organizationId: orgId },
    })
    if (!existing) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 })
    }

    await prisma.lead.delete({ where: { id: params.id } })

    return NextResponse.json({ message: 'Lead deleted successfully' })
  } catch (error) {
    try { return handleAuthError(error) } catch {}
    console.error('Error deleting lead:', error)
    return NextResponse.json({ error: 'Failed to delete lead' }, { status: 500 })
  }
}
