import { randomBytes } from 'crypto'

const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'

export const DO_NOT_CONTACT_MESSAGE = 'Everyone selected is marked Do Not Contact, so nothing was sent.'

// A lead opts out through the Do Not Contact flag or the "Do Not Contact" (UNSUBSCRIBED) status.
export function canEmailLead(lead: { doNotContact: boolean; status: string }): boolean {
  return !lead.doNotContact && lead.status !== 'UNSUBSCRIBED'
}

// Store trackingId on the Email record: the unsubscribe link looks the lead up by it.
export function withUnsubscribe(html: string) {
  const trackingId = randomBytes(16).toString('hex')
  const link = `${appUrl}/api/unsubscribe/${trackingId}`
  return {
    trackingId,
    headers: { 'List-Unsubscribe': `<${link}>` },
    html: `${html}<br><p style="font-size:11px;color:#999;margin-top:20px;">If you no longer wish to receive these emails, <a href="${link}" style="color:#999;">unsubscribe here</a>.</p>`,
  }
}
