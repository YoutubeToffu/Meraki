import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getRequiredSession, handleAuthError } from '@/lib/auth-helpers'
import { PIPELINE_STAGES } from '@/lib/pipeline'

export const dynamic = 'force-dynamic'

// GET /api/dashboard - The totals shown on the Dashboard
export async function GET() {
  try {
    const session = await getRequiredSession('earlier')
    const organizationId = (session.user as any).organizationId as string
    const [emailsSent, meetings, templates, byStatus] = await Promise.all([
      prisma.email.count({ where: { lead: { organizationId }, sentAt: { not: null } } }),
      prisma.meeting.count({ where: { lead: { organizationId }, status: { not: 'CANCELLED' } } }),
      prisma.emailTemplate.count({ where: { organizationId } }),
      prisma.lead.groupBy({ by: ['status'], where: { organizationId }, _count: { id: true } }),
    ])
    const count = (statuses: string[]) =>
      byStatus.filter((s) => statuses.includes(s.status)).reduce((sum, s) => sum + s._count.id, 0)
    return NextResponse.json({
      data: {
        totalLeads: byStatus.reduce((sum, s) => sum + s._count.id, 0),
        emailsSent,
        meetings,
        templates,
        pipeline: PIPELINE_STAGES.map((s) => ({ stage: s.stage, count: count(s.statuses) })),
      },
    })
  } catch (error) {
    try { return handleAuthError(error) } catch {}
    console.error('Dashboard error:', error)
    return NextResponse.json({ error: 'Failed to load the dashboard' }, { status: 500 })
  }
}
