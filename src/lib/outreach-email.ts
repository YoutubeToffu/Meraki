import { randomBytes } from 'crypto'
import { prisma } from '@/lib/prisma'
import type { OrgMailer, OutgoingEmail } from '@/lib/email-config'

const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'

export const DO_NOT_CONTACT_MESSAGE = 'Everyone selected is marked Do Not Contact, so nothing was sent.'

// A lead opts out through the Do Not Contact flag or the "Do Not Contact" (UNSUBSCRIBED) status.
export function canEmailLead(lead: { doNotContact: boolean; status: string }): boolean {
  return !lead.doNotContact && lead.status !== 'UNSUBSCRIBED'
}

export interface EmailLead {
  email: string
  firstName: string | null
  lastName: string | null
  company?: string | null
  jobTitle?: string | null
}

export interface EmailSender {
  from: string
  name: string
  replyTo?: string
  signature: string
}

// Who the email comes from: the person sending it, or the account owner for emails that go out by themselves.
export async function getEmailSender(organizationId: string, mailer: OrgMailer, userId?: string): Promise<EmailSender> {
  const select = { name: true, senderName: true, replyToEmail: true, emailSignature: true }
  const user = userId
    ? await prisma.user.findFirst({ where: { id: userId, organizationId }, select })
    : await prisma.user.findFirst({ where: { organizationId, role: 'OWNER' }, orderBy: { createdAt: 'asc' }, select })
  const address = mailer.from.match(/<([^<>]+)>\s*$/)?.[1] ?? mailer.from
  const senderName = user?.senderName?.replace(/[<>"\r\n]/g, '').trim()
  return {
    from: senderName ? `${senderName} <${address}>` : mailer.from,
    name: senderName || user?.name || '',
    replyTo: user?.replyToEmail || undefined,
    signature: user?.emailSignature?.trim() || '',
  }
}

// {{name}} or {{name | words to use when it is empty}}
const PLACEHOLDER = /\{\{\s*(\w+)\s*(?:\|\s*([^}]+))?\}\}/g

function valuesFor(lead: EmailLead, senderName: string): Record<string, string> {
  const fullName = [lead.firstName, lead.lastName].filter(Boolean).join(' ')
  return {
    firstname: lead.firstName || '',
    lastname: lead.lastName || '',
    fullname: fullName,
    name: fullName,
    email: lead.email,
    company: lead.company || '',
    jobtitle: lead.jobTitle || '',
    sendername: senderName,
  }
}

// "Hi {{firstName}}" should still read well when we do not know the name
const WHEN_EMPTY: Record<string, string> = { firstname: 'there', fullname: 'there', name: 'there' }

export function personalize(text: string, lead: EmailLead, senderName = ''): string {
  const values = valuesFor(lead, senderName)
  return text.replace(PLACEHOLDER, (_, key: string, fallback?: string) => {
    const name = key.toLowerCase()
    return values[name] || fallback?.trim() || WHEN_EMPTY[name] || ''
  })
}

// Placeholders such as {{product}} that we cannot fill in, so the customer has to write them first.
export function unfilledPlaceholders(...texts: (string | null | undefined)[]): string[] {
  const known = valuesFor({ email: '', firstName: null, lastName: null }, '')
  const found = texts.flatMap((text) => Array.from((text || '').matchAll(PLACEHOLDER)))
  return Array.from(new Set(found.filter((m) => !(m[1].toLowerCase() in known) && !m[2]).map((m) => m[1])))
}

export function unfilledMessage(names: string[]): string {
  const list = names.slice(0, 5).map((n) => `{{${n}}}`).join(', ')
  return `Fill in these blanks before sending: ${list}${names.length > 5 ? ' and more' : ''}.`
}

function sanitizeHtml(text: string): string {
  return text
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    .replace(/<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi, '')
    .replace(/<embed\b[^>]*\/?>/gi, '')
    .replace(/<form\b[^<]*(?:(?!<\/form>)<[^<]*)*<\/form>/gi, '')
    .replace(/\bon\w+\s*=/gi, 'data-blocked=')
    .replace(/javascript:/gi, 'blocked:')
}

const LINK = /href=["'](https?:\/\/[^"']+)["']/gi

function trackLinks(html: string, trackingId: string): string {
  return html.replace(LINK, (match, url: string) =>
    url.includes('/api/track/') || url.includes('/api/unsubscribe/')
      ? match
      : `href="${appUrl}/api/track/click/${trackingId}?url=${encodeURIComponent(url)}"`,
  )
}

// Where a tracked link may lead: only to an address that is in the email we sent.
export function sentLink(emailBody: string, url: string): string | null {
  const sent = Array.from(emailBody.matchAll(LINK)).some((m) => m[1] === url)
  return sent ? url.replace(/&amp;/gi, '&') : null
}

export interface OutreachEmail {
  message: OutgoingEmail
  // Save these on the Email record: the tracking and unsubscribe links look it up by trackingId.
  record: { subject: string; body: string; trackingId: string }
}

// One finished email: names filled in, signature, open and click tracking, and an unsubscribe link.
export function buildOutreachEmail(input: { subject: string; body: string; lead: EmailLead; sender: EmailSender }): OutreachEmail {
  const { lead, sender } = input
  const trackingId = randomBytes(16).toString('hex')
  const subject = personalize(input.subject, lead, sender.name)
  const text = personalize(input.body, lead, sender.name)
  const body = sanitizeHtml(sender.signature ? `${text}\n\n${sender.signature}` : text)
  const unsubscribe = `${appUrl}/api/unsubscribe/${trackingId}`
  return {
    record: { subject, body, trackingId },
    message: {
      from: sender.from,
      to: lead.email,
      subject,
      ...(sender.replyTo ? { replyTo: sender.replyTo } : {}),
      headers: { 'List-Unsubscribe': `<${unsubscribe}>` },
      html:
        trackLinks(body, trackingId).replace(/\n/g, '<br>') +
        `<img src="${appUrl}/api/track/open/${trackingId}" width="1" height="1" style="display:none" alt="" />` +
        `<br><p style="font-size:11px;color:#999;margin-top:20px;">If you no longer wish to receive these emails, <a href="${unsubscribe}" style="color:#999;">unsubscribe here</a>.</p>`,
    },
  }
}
