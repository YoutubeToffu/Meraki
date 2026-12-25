import { NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { getRequiredSession, handleAuthError } from '@/lib/auth-helpers'
import { getOrgMailer, dailyLimitProblem, EMAIL_NOT_CONFIGURED_MESSAGE } from '@/lib/email-config'
import {
  buildOutreachEmail,
  canEmailLead,
  DO_NOT_CONTACT_MESSAGE,
  getEmailSender,
  unfilledMessage,
  unfilledPlaceholders,
} from '@/lib/outreach-email'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

const sendEmailSchema = z.object({
  leadIds: z.array(z.string()).min(1, 'At least one lead is required'),
  subject: z.string().min(1, 'Subject is required'),
  body: z.string().min(1, 'Body is required'),
})

// POST /api/emails/send - Send email to one or more leads
export async function POST(request: Request) {
  try {
    const session = await getRequiredSession('crm')
    const orgId = (session.user as any).organizationId
    const userId = (session.user as any).id

    const rawBody = await request.json()
    const { leadIds, subject, body } = sendEmailSchema.parse(rawBody)

    const blanks = unfilledPlaceholders(subject, body)
    if (blanks.length > 0) return NextResponse.json({ error: unfilledMessage(blanks) }, { status: 400 })

    // Fetch leads that belong to this org
    const leads = await prisma.lead.findMany({
      where: {
        id: { in: leadIds },
        organizationId: orgId,
      },
      select: { id: true, email: true, firstName: true, lastName: true, company: true, jobTitle: true, status: true, doNotContact: true },
    })

    if (leads.length === 0) {
      return NextResponse.json(
        { error: 'No valid leads found' },
        { status: 404 }
      )
    }

    const recipients = leads.filter(canEmailLead)
    const skipped = leads.length - recipients.length
    if (recipients.length === 0) {
      return NextResponse.json({ error: DO_NOT_CONTACT_MESSAGE }, { status: 400 })
    }

    const mailer = await getOrgMailer(orgId)
    if (!mailer) {
      return NextResponse.json({ error: EMAIL_NOT_CONFIGURED_MESSAGE }, { status: 400 })
    }
    const limitProblem = await dailyLimitProblem(mailer, recipients.length)
    if (limitProblem) return NextResponse.json({ error: limitProblem }, { status: 400 })
    const sender = await getEmailSender(orgId, mailer, userId)
    const results: { leadId: string; success: boolean; error?: string }[] = []

    for (const lead of recipients) {
      try {
        const { message, record } = buildOutreachEmail({ subject, body, lead, sender })
        const { data: sendData, error: sendError } = await mailer.client.emails.send(message)

        if (sendError) {
          results.push({ leadId: lead.id, success: false, error: sendError.message })
          continue
        }

        // Create Email record
        await prisma.email.create({
          data: {
            ...record,
            status: 'SENT',
            messageId: sendData?.id ?? null,
            sentAt: new Date(),
            leadId: lead.id,
            senderId: userId,
          },
        })

        // Log activity
        await prisma.activity.create({
          data: {
            type: 'EMAIL_SENT',
            title: `Email sent: ${record.subject}`,
            description: `Email sent to ${lead.firstName || ''} ${lead.lastName || ''} (${lead.email})`,
            leadId: lead.id,
            userId,
          },
        })

        // Update lastContactedAt
        await prisma.lead.update({
          where: { id: lead.id },
          data: { lastContactedAt: new Date() },
        })

        results.push({ leadId: lead.id, success: true })
      } catch (err) {
        results.push({
          leadId: lead.id,
          success: false,
          error: err instanceof Error ? err.message : 'Unknown error',
        })
      }
    }

    const successCount = results.filter((r) => r.success).length
    const failCount = results.filter((r) => !r.success).length

    return NextResponse.json({
      message: `Sent ${successCount} email(s)${failCount > 0 ? `, ${failCount} failed` : ''}${skipped > 0 ? `, skipped ${skipped} marked Do Not Contact` : ''}`,
      results,
    })
  } catch (error) {
    try {
      return handleAuthError(error)
    } catch {}
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.issues },
        { status: 400 }
      )
    }
    console.error('Error sending email:', error)
    return NextResponse.json(
      { error: 'Failed to send email' },
      { status: 500 }
    )
  }
}
