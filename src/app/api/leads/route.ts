import { NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { getRequiredSession, handleAuthError } from '@/lib/auth-helpers'
import { ALL_LEAD_STATUSES, applyOutreachRules, DUPLICATE_LEAD_MESSAGE, parseDateInput, endOfToday } from '@/lib/lead-outreach'
import { withInquiries } from '@/lib/inquiries'
import { startTriggeredSequences } from '@/lib/sequence-triggers'

export const dynamic = 'force-dynamic'

// Validation schema for creating a lead
const createLeadSchema = z.object({
  email: z.string().email(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  company: z.string().optional(),
  jobTitle: z.string().optional(),
  phone: z.string().optional(),
  location: z.string().optional(),
  linkedinUrl: z.string().url().optional(),
  website: z.string().url().optional(),
  sourceUrl: z.string().url().optional(),
  industry: z.string().optional(),
  companySize: z.string().optional(),
  seniority: z.string().optional(),
  status: z.enum(ALL_LEAD_STATUSES).optional(),
  replied: z.boolean().optional(),
  callBooked: z.boolean().optional(),
  linkSent: z.boolean().optional(),
  nextFollowUp: z.string().optional(),
  lastContactedAt: z.string().optional(),
  notes: z.string().optional(),
  source: z.enum([
    'MANUAL',
    'LINKEDIN',
    'WEBSITE_FORM',
    'EMAIL_CAMPAIGN',
    'REFERRAL',
    'COLD_OUTREACH',
    'INBOUND',
    'EVENT',
    'API',
  ]).default('MANUAL'),
  tags: z.array(z.string()).optional(),
  customFields: z.record(z.string(), z.any()).optional(),
})

// GET /api/leads - Get all leads with filtering
export async function GET(request: Request) {
  try {
    const session = await getRequiredSession('crm')
    const orgId = (session.user as any).organizationId

    const { searchParams } = new URL(request.url)
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'))
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '50')))
    const status = searchParams.get('status')
    const source = searchParams.get('source')
    const search = searchParams.get('search')
    const sortBy = searchParams.get('sortBy') || 'createdAt'
    const sortOrder = searchParams.get('sortOrder') === 'asc' ? 'asc' : 'desc'

    const where: any = { organizationId: orgId }

    if (status) where.status = status
    if (source) where.source = source
    if (searchParams.get('followUpDue') === 'true') {
      where.nextFollowUp = { lte: endOfToday() }
    }
    if (search) {
      where.OR = [
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { company: { contains: search, mode: 'insensitive' } },
      ]
    }

    // Hide leads already enrolled in the given sequence
    const excludeSequenceId = searchParams.get('excludeSequenceId')
    if (excludeSequenceId) {
      where.sequenceEnrollments = { none: { sequenceId: excludeSequenceId } }
    }

    // Return every matching lead id (used by "Select all")
    if (searchParams.get('idsOnly') === 'true') {
      const rows = await prisma.lead.findMany({ where, select: { id: true }, orderBy: { createdAt: 'desc' } })
      return NextResponse.json({ ids: rows.map((r) => r.id) })
    }

    const allowedSortFields = ['createdAt', 'updatedAt', 'score', 'firstName', 'lastName', 'company']
    const orderField = allowedSortFields.includes(sortBy) ? sortBy : 'createdAt'

    const [leads, total, statTotal, statReplied, statCalls, statCustomers, statDue] = await Promise.all([
      prisma.lead.findMany({
        where,
        orderBy: { [orderField]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          assignedTo: { select: { id: true, name: true, email: true } },
        },
      }),
      prisma.lead.count({ where }),
      prisma.lead.count({ where: { organizationId: orgId } }),
      prisma.lead.count({ where: { organizationId: orgId, replied: true } }),
      prisma.lead.count({ where: { organizationId: orgId, callBooked: true } }),
      prisma.lead.count({ where: { organizationId: orgId, status: 'CUSTOMER' } }),
      prisma.lead.count({
        where: { organizationId: orgId, nextFollowUp: { lte: endOfToday() }, status: { notIn: ['CUSTOMER', 'LOST', 'UNSUBSCRIBED'] } },
      }),
    ])

    return NextResponse.json({
      data: await withInquiries(orgId, leads),
      stats: { total: statTotal, replied: statReplied, callsBooked: statCalls, customers: statCustomers, followUpsDue: statDue },
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    })
  } catch (error) {
    try { return handleAuthError(error) } catch {}
    console.error('Error fetching leads:', error)
    return NextResponse.json(
      { error: 'Failed to fetch leads' },
      { status: 500 }
    )
  }
}

// POST /api/leads - Create a new lead
export async function POST(request: Request) {
  try {
    const session = await getRequiredSession('crm')
    const orgId = (session.user as any).organizationId
    const userId = (session.user as any).id

    const body = await request.json()
    const parsed = createLeadSchema.parse(body)
    const { nextFollowUp, lastContactedAt, ...parsedRest } = parsed
    const validatedData = applyOutreachRules(null, {
      ...parsedRest,
      ...(nextFollowUp !== undefined ? { nextFollowUp: parseDateInput(nextFollowUp) } : {}),
      ...(lastContactedAt !== undefined ? { lastContactedAt: parseDateInput(lastContactedAt) } : {}),
    }) as Omit<typeof parsedRest, never> & { nextFollowUp?: Date | null; lastContactedAt?: Date | null }

    const existing = await prisma.lead.findFirst({
      where: { email: { equals: validatedData.email, mode: 'insensitive' }, organizationId: orgId },
    })
    if (existing) {
      // Import mode: update the existing lead with the provided non-empty values
      if (new URL(request.url).searchParams.get('upsert') === 'true') {
        const { email: _email, source, tags, ...rest } = validatedData
        const updated = await prisma.lead.update({
          where: { id: existing.id },
          data: {
            ...rest,
            ...(body.source ? { source } : {}),
            ...(tags ? { tags } : {}),
          },
        })
        await startTriggeredSequences(orgId, updated.id, { type: 'LEAD_CHANGED', before: existing, after: updated })
        return NextResponse.json({ data: updated, message: 'Lead updated successfully' })
      }
      return NextResponse.json({ error: DUPLICATE_LEAD_MESSAGE }, { status: 409 })
    }

    const lead = await prisma.lead.create({
      data: {
        ...validatedData,
        tags: validatedData.tags || [],
        organizationId: orgId,
      },
    })

    // Log activity
    await prisma.activity.create({
      data: {
        type: 'NOTE_ADDED',
        title: 'Lead created',
        description: `Lead ${validatedData.firstName || ''} ${validatedData.lastName || ''} (${validatedData.email}) was added`,
        leadId: lead.id,
        userId,
      },
    })
    await startTriggeredSequences(orgId, lead.id, { type: 'LEAD_CHANGED', before: null, after: lead })

    return NextResponse.json(
      { data: lead, message: 'Lead created successfully' },
      { status: 201 }
    )
  } catch (error) {
    try { return handleAuthError(error) } catch {}
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.issues },
        { status: 400 }
      )
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return NextResponse.json({ error: DUPLICATE_LEAD_MESSAGE }, { status: 409 })
    }
    console.error('Error creating lead:', error)
    return NextResponse.json(
      { error: 'Failed to create lead' },
      { status: 500 }
    )
  }
}
