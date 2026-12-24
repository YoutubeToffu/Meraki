import { NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { getRequiredSession, handleAuthError } from '@/lib/auth-helpers'
import { getOrgMailer, dailyLimitProblem, EMAIL_NOT_CONFIGURED_MESSAGE } from '@/lib/email-config'
import { canEmailLead, withUnsubscribe, DO_NOT_CONTACT_MESSAGE } from '@/lib/outreach-email'

export const dynamic = 'force-dynamic'

const createCampaignSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string().optional(),
  type: z.enum(['EMAIL_BLAST', 'DRIP', 'NEWSLETTER', 'PRODUCT_UPDATE', 'EVENT']).default('EMAIL_BLAST'),
  templateId: z.string().min(1, 'Template is required'),
  leadIds: z.array(z.string()).min(1, 'At least one lead is required'),
  sendNow: z.boolean().default(false),
})

// GET /api/campaigns - List campaigns
export async function GET() {
  try {
    const session = await getRequiredSession()
    const orgId = (session.user as any).organizationId

    const campaigns = await prisma.campaign.findMany({
      where: { organizationId: orgId },
      orderBy: { createdAt: 'desc' },
      include: {
        emails: {
          select: { id: true, status: true },
        },
      },
    })

    const data = campaigns.map((c) => ({
      ...c,
      totalSent: c.emails.filter((e) => e.status !== 'DRAFT').length,
      emails: undefined,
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
    const session = await getRequiredSession()
    const orgId = (session.user as any).organizationId
    const userId = (session.user as any).id

    const body = await request.json()
    const { name, description, type, templateId, leadIds, sendNow } = createCampaignSchema.parse(body)

    // Verify template belongs to this org
    const template = await prisma.emailTemplate.findFirst({
      where: { id: templateId, organizationId: orgId },
    })
    if (!template) {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 })
    }

    // Verify leads belong to this org
    const leads = await prisma.lead.findMany({
      where: { id: { in: leadIds }, organizationId: orgId },
      select: { id: true, email: true, firstName: true, lastName: true, company: true, status: true, doNotContact: true },
    })
    if (leads.length === 0) {
      return NextResponse.json({ error: 'No valid leads found' }, { status: 404 })
    }

    const mailer = sendNow ? await getOrgMailer(orgId) : null
    if (sendNow && !mailer) {
      return NextResponse.json({ error: EMAIL_NOT_CONFIGURED_MESSAGE }, { status: 400 })
    }

    const recipients = leads.filter(canEmailLead)
    const skipped = leads.length - recipients.length
    if (sendNow && recipients.length === 0) {
      return NextResponse.json({ error: DO_NOT_CONTACT_MESSAGE }, { status: 400 })
    }

    const limitProblem = mailer && (await dailyLimitProblem(mailer, recipients.length))
    if (limitProblem) return NextResponse.json({ error: limitProblem }, { status: 400 })

    // Create campaign
    const campaign = await prisma.campaign.create({
      data: {
        name,
        description,
        type,
        status: sendNow ? 'ACTIVE' : 'DRAFT',
        startDate: sendNow ? new Date() : null,
        organizationId: orgId,
        settings: { templateId },
      },
    })

    if (sendNow && mailer) {
      let sentCount = 0

      for (const lead of recipients) {
        try {
          // Personalize template
          let subject = template.subject
          let emailBody = template.body
          const vars: Record<string, string> = {
            firstName: lead.firstName || '',
            lastName: lead.lastName || '',
            email: lead.email,
            company: lead.company || '',
            name: [lead.firstName, lead.lastName].filter(Boolean).join(' ') || 'there',
          }
          for (const [key, val] of Object.entries(vars)) {
            subject = subject.replace(new RegExp(`{{${key}}}`, 'gi'), val)
            emailBody = emailBody.replace(new RegExp(`{{${key}}}`, 'gi'), val)
          }

          const { trackingId, headers, html } = withUnsubscribe(emailBody.replace(/\n/g, '<br>'))
          const { error: sendError } = await mailer.client.emails.send({
            from: mailer.from,
            to: lead.email,
            subject,
            html,
            headers,
          })

          const emailStatus = sendError ? 'FAILED' : 'SENT'

          await prisma.email.create({
            data: {
              subject,
              body: emailBody,
              status: emailStatus,
              trackingId,
              sentAt: sendError ? null : new Date(),
              leadId: lead.id,
              senderId: userId,
              campaignId: campaign.id,
              templateId: template.id,
            },
          })

          if (!sendError) {
            sentCount++
            await prisma.activity.create({
              data: {
                type: 'EMAIL_SENT',
                title: `Campaign email sent: ${name}`,
                description: `Email "${subject}" sent to ${lead.email}`,
                leadId: lead.id,
                userId,
              },
            })

            await prisma.lead.update({
              where: { id: lead.id },
              data: { lastContactedAt: new Date() },
            })
          }
        } catch {
          // individual send failure, continue
        }
      }

      // Update campaign stats
      await prisma.campaign.update({
        where: { id: campaign.id },
        data: {
          totalSent: sentCount,
          status: 'COMPLETED',
          endDate: new Date(),
        },
      })

      return NextResponse.json({
        data: campaign,
        message: `Campaign sent to ${sentCount} of ${recipients.length} leads${skipped > 0 ? `, skipped ${skipped} marked Do Not Contact` : ''}`,
      }, { status: 201 })
    }

    return NextResponse.json({
      data: campaign,
      message: 'Campaign created as draft',
    }, { status: 201 })
  } catch (error) {
    try { return handleAuthError(error) } catch {}
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Validation error', details: error.issues }, { status: 400 })
    }
    console.error('Error creating campaign:', error)
    return NextResponse.json({ error: 'Failed to create campaign' }, { status: 500 })
  }
}
