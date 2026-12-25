import type { Prisma } from '@prisma/client'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { getOrgMailer, dailyLimitProblem, EMAIL_NOT_CONFIGURED_MESSAGE, type OrgMailer } from '@/lib/email-config'
import {
  buildOutreachEmail,
  canEmailLead,
  DO_NOT_CONTACT_MESSAGE,
  getEmailSender,
  unfilledMessage,
  unfilledPlaceholders,
} from '@/lib/outreach-email'

export const campaignSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  description: z.string().optional(),
  type: z.enum(['EMAIL_BLAST', 'DRIP', 'NEWSLETTER', 'PRODUCT_UPDATE', 'EVENT']).default('EMAIL_BLAST'),
  templateId: z.string().min(1, 'Template is required'),
  leadIds: z.array(z.string()).min(1, 'At least one lead is required'),
  sendNow: z.boolean().default(false),
})

export class CampaignError extends Error {
  constructor(message: string, public status = 400) {
    super(message)
  }
}

type Sending = {
  organizationId: string
  userId: string
  template: Prisma.EmailTemplateGetPayload<object>
  recipients: { id: string; email: string; firstName: string | null; lastName: string | null; company: string | null; jobTitle: string | null }[]
  skipped: number
  mailer: OrgMailer
}

async function prepare(organizationId: string, userId: string, input: z.infer<typeof campaignSchema>) {
  const template = await prisma.emailTemplate.findFirst({ where: { id: input.templateId, organizationId } })
  if (!template) throw new CampaignError('Template not found', 404)
  const leads = await prisma.lead.findMany({
    where: { id: { in: input.leadIds }, organizationId },
    select: { id: true, email: true, firstName: true, lastName: true, company: true, jobTitle: true, status: true, doNotContact: true },
  })
  if (leads.length === 0) throw new CampaignError('No valid leads found', 404)

  const details = {
    name: input.name,
    description: input.description ?? null,
    type: input.type,
    // The recipients stay on the draft until it is sent
    settings: { templateId: template.id, leadIds: leads.map((l) => l.id) },
  }
  if (!input.sendNow) return { details, sending: null }

  const mailer = await getOrgMailer(organizationId)
  if (!mailer) throw new CampaignError(EMAIL_NOT_CONFIGURED_MESSAGE)
  const blanks = unfilledPlaceholders(template.subject, template.body)
  if (blanks.length > 0) throw new CampaignError(unfilledMessage(blanks))
  const recipients = leads.filter(canEmailLead)
  if (recipients.length === 0) throw new CampaignError(DO_NOT_CONTACT_MESSAGE)
  const limitProblem = await dailyLimitProblem(mailer, recipients.length)
  if (limitProblem) throw new CampaignError(limitProblem)

  const sending: Sending = { organizationId, userId, template, recipients, skipped: leads.length - recipients.length, mailer }
  return { details, sending }
}

async function send(campaign: { id: string; name: string }, { organizationId, userId, template, recipients, skipped, mailer }: Sending) {
  const sender = await getEmailSender(organizationId, mailer, userId)
  let sent = 0
  for (const lead of recipients) {
    try {
      const { message, record } = buildOutreachEmail({ subject: template.subject, body: template.body, lead, sender })
      const { data, error } = await mailer.client.emails.send(message)
      await prisma.email.create({
        data: {
          ...record,
          status: error ? 'FAILED' : 'SENT',
          sentAt: error ? null : new Date(),
          messageId: data?.id ?? null,
          leadId: lead.id,
          senderId: userId,
          campaignId: campaign.id,
          templateId: template.id,
        },
      })
      if (error) continue
      sent++
      await prisma.activity.create({
        data: {
          type: 'EMAIL_SENT',
          title: `Campaign email sent: ${campaign.name}`,
          description: `Email "${record.subject}" sent to ${lead.email}`,
          leadId: lead.id,
          userId,
        },
      })
      await prisma.lead.update({ where: { id: lead.id }, data: { lastContactedAt: new Date() } })
    } catch (error) {
      // One failed email must not stop the rest
      console.error(`Campaign ${campaign.id}: could not email lead ${lead.id}:`, error)
    }
  }
  await prisma.campaign.update({
    where: { id: campaign.id },
    data: { totalSent: sent, status: 'COMPLETED', endDate: new Date() },
  })
  return `Campaign sent to ${sent} of ${recipients.length} leads${skipped > 0 ? `, skipped ${skipped} marked Do Not Contact` : ''}`
}

export async function createCampaign(organizationId: string, userId: string, input: z.infer<typeof campaignSchema>) {
  const { details, sending } = await prepare(organizationId, userId, input)
  const campaign = await prisma.campaign.create({
    data: { ...details, organizationId, status: sending ? 'ACTIVE' : 'DRAFT', startDate: sending ? new Date() : null },
  })
  return { campaign, message: sending ? await send(campaign, sending) : 'Campaign created as draft' }
}

export async function updateDraft(id: string, organizationId: string, userId: string, input: z.infer<typeof campaignSchema>) {
  const { details, sending } = await prepare(organizationId, userId, input)
  // Moving it out of DRAFT in one step keeps a double click from sending twice
  const changed = await prisma.campaign.updateMany({
    where: { id, organizationId, status: 'DRAFT' },
    data: { ...details, ...(sending ? { status: 'ACTIVE' as const, startDate: new Date() } : {}) },
  })
  if (changed.count === 0) throw new CampaignError('This draft was already sent or deleted.', 409)
  return { message: sending ? await send({ id, name: details.name }, sending) : 'Draft saved' }
}
