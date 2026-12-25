import { Resend } from 'resend'
import { prisma } from '@/lib/prisma'
import { decryptSecret } from '@/lib/secrets'
import { createGmailClient, gmailRemainingToday } from '@/lib/gmail'

export { decryptSecret, encryptSecret } from '@/lib/secrets'

export interface OutgoingEmail {
  from: string
  to: string
  subject: string
  html: string
  replyTo?: string
  headers?: Record<string, string>
}

export interface MailClient {
  emails: {
    send(email: OutgoingEmail): Promise<{ data: { id: string } | null; error: { message: string } | null }>
  }
}

export interface OrgMailer {
  client: MailClient
  from: string
  // How many more emails can go out today; null when there is no limit on our side
  remainingToday: () => Promise<number | null>
}

export const EMAIL_NOT_CONFIGURED_MESSAGE = 'Your email is not connected. Connect it in Settings → Email.'

export const DAILY_LIMIT_MESSAGE = 'You have reached today\'s email limit. Please try again tomorrow.'

// Checked before sending to a list, so a list is never cut off halfway.
export async function dailyLimitProblem(mailer: OrgMailer, recipients: number): Promise<string | null> {
  const left = await mailer.remainingToday()
  if (left === null || recipients <= left) return null
  return left === 0
    ? DAILY_LIMIT_MESSAGE
    : `You can send ${left} more email${left === 1 ? '' : 's'} today, but you chose ${recipients} people. Choose fewer and send the rest tomorrow.`
}

// The organization's Gmail if they connected it, otherwise their own Resend account; null if neither works.
// An ended Gmail connection does not fall back to Resend, so emails never switch to another address by surprise.
export async function getOrgMailer(organizationId: string): Promise<OrgMailer | null> {
  const gmail = await prisma.integration.findUnique({
    where: { organizationId_type: { organizationId, type: 'GMAIL' } },
    select: { status: true, settings: true, organization: { select: { name: true } } },
  })
  if (gmail && gmail.status !== 'DISCONNECTED') {
    const email = (gmail.settings as { email?: string } | null)?.email
    if (gmail.status !== 'CONNECTED' || !email) return null
    return {
      client: createGmailClient(organizationId),
      from: `${gmail.organization.name.replace(/[<>]/g, '')} <${email}>`,
      remainingToday: () => gmailRemainingToday(organizationId),
    }
  }

  const config = await prisma.emailConfig.findUnique({ where: { organizationId } })
  if (!config) return null
  const from = config.fromName ? `${config.fromName} <${config.fromEmail}>` : config.fromEmail
  return { client: new Resend(decryptSecret(config.apiKeyEnc)), from, remainingToday: async () => null }
}
