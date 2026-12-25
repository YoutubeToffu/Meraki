import { Resend } from 'resend'
import { prisma } from '@/lib/prisma'

export interface Inquiry {
  at: string | null // null for ones saved before answers were kept with their date
  text: string
}

interface FormField {
  id: string
  label: string
  type?: string
  mapTo?: string
}

const MAX_ANSWER = 2000
const MAX_ALERTS_PER_HOUR = 20
const CONTACT_FIELDS = ['email', 'firstName', 'lastName', 'company', 'jobTitle', 'phone']

/** What someone wrote in a form besides their contact details, one "Label: answer" per line. */
export function describeAnswers(fields: unknown, data: unknown): string {
  if (!Array.isArray(fields) || !data || typeof data !== 'object') return ''
  const answers = data as Record<string, unknown>
  return (fields as FormField[])
    .filter((f) => !CONTACT_FIELDS.includes(f.mapTo ?? ''))
    .flatMap((f) => {
      const value = answers[f.id] ?? answers[f.label]
      const text = f.type === 'checkbox' ? (String(value) === 'true' ? 'Yes' : '') : String(value ?? '').trim()
      return text ? [`${f.label}: ${text.slice(0, MAX_ANSWER)}`] : []
    })
    .join('\n')
}

/** Adds what each lead wrote in the business's forms, newest first. */
export async function withInquiries<T extends { id: string; source: string; customFields: unknown }>(
  organizationId: string,
  leads: T[],
): Promise<(T & { inquiries: Inquiry[] })[]> {
  const saved = await prisma.activity.findMany({
    where: { leadId: { in: leads.map((l) => l.id) }, lead: { organizationId }, type: 'FORM_SUBMITTED', description: { not: null } },
    orderBy: { createdAt: 'desc' },
    select: { leadId: true, description: true, createdAt: true },
  })
  const byLead = new Map<string, Inquiry[]>()
  for (const { leadId, description, createdAt } of saved) {
    byLead.set(leadId, [...(byLead.get(leadId) ?? []), { at: createdAt.toISOString(), text: description ?? '' }])
  }

  // Older answers are only on the lead, under the ids of the form's fields
  const older = leads.some((l) => l.source === 'WEBSITE_FORM' && !byLead.has(l.id))
  const forms = older ? await prisma.leadForm.findMany({ where: { organizationId }, select: { fields: true } }) : []
  return leads.map((lead) => {
    const inquiries = byLead.get(lead.id)
    if (inquiries || lead.source !== 'WEBSITE_FORM') return { ...lead, inquiries: inquiries ?? [] }
    const text = forms.map((f) => describeAnswers(f.fields, lead.customFields)).find(Boolean)
    return { ...lead, inquiries: text ? [{ at: null, text }] : [] }
  })
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Emails the business owner about a form someone just filled in. Never throws: the inquiry is already saved. */
export async function alertOwner(
  organizationId: string,
  formName: string,
  lead: { email: string; firstName: string | null; lastName: string | null; phone: string | null },
  answers: string,
): Promise<void> {
  if (!process.env.RESEND_API_KEY) return
  try {
    // Forms are public, so a flood of entries must not become a flood of emails
    const recent = await prisma.activity.count({
      where: { type: 'FORM_SUBMITTED', createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) }, lead: { organizationId } },
    })
    if (recent > MAX_ALERTS_PER_HOUR) return
    const owner = await prisma.user.findFirst({
      where: { organizationId, role: 'OWNER' },
      orderBy: { createdAt: 'asc' },
      select: { email: true },
    })
    if (!owner?.email) return

    const name = [lead.firstName, lead.lastName].filter(Boolean).join(' ').replace(/\s+/g, ' ').slice(0, 80)
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
    const details = [name && `Name: ${name}`, `Email: ${lead.email}`, lead.phone && `Phone: ${lead.phone.slice(0, 80)}`, answers]
      .filter(Boolean)
      .join('\n')
    const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: process.env.EMAIL_FROM || 'connect@growzenai.com',
      to: owner.email,
      ...(/^[^\s@<>,]+@[^\s@<>,]+\.[^\s@<>,]+$/.test(lead.email) && { replyTo: lead.email }),
      subject: `New inquiry from ${name || lead.email}`,
      html:
        `<p>Someone filled in your form "${escapeHtml(formName)}":</p>` +
        `<p>${escapeHtml(details).replace(/\n/g, '<br>')}</p>` +
        `<p>Reply to this email to answer them, or <a href="${appUrl}/dashboard/leads?search=${encodeURIComponent(lead.email)}">open your list</a>.</p>`,
    })
    if (error) console.error('Inquiry alert failed:', error.message)
  } catch (err) {
    console.error('Inquiry alert failed:', err)
  }
}
