import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getRequiredSession, handleAuthError } from '@/lib/auth-helpers'

export const dynamic = 'force-dynamic'

// GET /api/sequences/[id]/enrollments - who is enrolled and what has been sent to each lead
export async function GET(_request: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  try {
    const session = await getRequiredSession('crm')
    const orgId = (session.user as any).organizationId

    const sequence = await prisma.sequence.findFirst({
      where: { id: params.id, organizationId: orgId },
      select: {
        id: true,
        name: true,
        steps: { orderBy: { order: 'asc' }, select: { id: true, order: true, type: true, subject: true } },
      },
    })
    if (!sequence) {
      return NextResponse.json({ error: 'Sequence not found' }, { status: 404 })
    }

    const enrollments = await prisma.sequenceEnrollment.findMany({
      where: { sequenceId: sequence.id },
      orderBy: { enrolledAt: 'desc' },
      include: {
        lead: {
          select: { id: true, firstName: true, lastName: true, email: true, company: true, replied: true },
        },
      },
    })

    const emails = await prisma.email.findMany({
      where: { sequenceEnrollmentId: { in: enrollments.map((e) => e.id) } },
      orderBy: { createdAt: 'asc' },
      select: {
        sequenceEnrollmentId: true,
        subject: true,
        status: true,
        sentAt: true,
        openedAt: true,
        clickedAt: true,
        repliedAt: true,
        bouncedAt: true,
      },
    })

    const emailsByEnrollment = new Map<string, typeof emails>()
    for (const e of emails) {
      const key = e.sequenceEnrollmentId as string
      emailsByEnrollment.set(key, [...(emailsByEnrollment.get(key) || []), e])
    }

    return NextResponse.json({
      data: {
        sequence: { id: sequence.id, name: sequence.name, steps: sequence.steps },
        enrollments: enrollments.map((en) => ({
          id: en.id,
          status: en.status,
          currentStep: en.currentStep,
          enrolledAt: en.enrolledAt,
          completedAt: en.completedAt,
          nextStepAt: en.nextStepAt,
          lead: en.lead,
          emails: emailsByEnrollment.get(en.id) || [],
        })),
      },
    })
  } catch (error) {
    try { return handleAuthError(error) } catch {}
    console.error('Error fetching sequence enrollments:', error)
    return NextResponse.json({ error: 'Failed to fetch enrollments' }, { status: 500 })
  }
}
