import { NextResponse } from 'next/server'
import { Resend } from 'resend'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

type ResendEvent = { type: string; data?: { email_id?: string; bounce_type?: string } }

// Checks that the message really comes from Resend. Every Resend account has its own secret,
// so RESEND_WEBHOOK_SECRET can hold several, separated by commas.
function verifiedEvent(payload: string, headers: Headers, secrets: string[]): ResendEvent | null {
  const signed = {
    id: headers.get('svix-id') ?? '',
    timestamp: headers.get('svix-timestamp') ?? '',
    signature: headers.get('svix-signature') ?? '',
  }
  const { webhooks } = new Resend('only-checks-signatures')
  for (const webhookSecret of secrets) {
    try {
      return webhooks.verify({ payload, headers: signed, webhookSecret }) as ResendEvent
    } catch {
      // Not signed with this one
    }
  }
  return null
}

// POST /api/webhooks/resend â€” Handle Resend webhook events
// Configure in Resend dashboard: https://resend.com/webhooks
// Events: email.delivered, email.opened, email.clicked, email.bounced, email.complained
export async function POST(request: Request) {
  try {
    const secrets = (process.env.RESEND_WEBHOOK_SECRET || '').split(',').map((v) => v.trim()).filter(Boolean)
    if (secrets.length === 0) {
      return NextResponse.json({ error: 'Email updates are not set up' }, { status: 503 })
    }
    const event = verifiedEvent(await request.text(), request.headers, secrets)
    if (!event) return NextResponse.json({ error: 'Bad signature' }, { status: 401 })
    const { type, data } = event

    switch (type) {
      case 'email.delivered': {
        if (data?.email_id) {
          await prisma.email.updateMany({
            where: { messageId: data.email_id, status: 'SENT' },
            data: { status: 'DELIVERED' },
          })
        }
        break
      }

      case 'email.opened': {
        if (data?.email_id) {
          const email = await prisma.email.findFirst({
            where: { messageId: data.email_id },
          })
          if (email && !email.openedAt) {
            await prisma.email.update({
              where: { id: email.id },
              data: { openedAt: new Date(), ...(['SENT', 'DELIVERED'].includes(email.status) ? { status: 'OPENED' as const } : {}) },
            })
            await prisma.activity.create({
              data: {
                type: 'EMAIL_OPENED',
                title: `Email opened: ${email.subject}`,
                leadId: email.leadId,
              },
            })
          }
        }
        break
      }

      case 'email.clicked': {
        if (data?.email_id) {
          const email = await prisma.email.findFirst({
            where: { messageId: data.email_id },
          })
          if (email && !email.clickedAt) {
            await prisma.email.update({
              where: { id: email.id },
              data: { clickedAt: new Date(), ...(['SENT', 'DELIVERED', 'OPENED'].includes(email.status) ? { status: 'CLICKED' as const } : {}) },
            })
            await prisma.activity.create({
              data: {
                type: 'EMAIL_CLICKED',
                title: `Link clicked: ${email.subject}`,
                leadId: email.leadId,
              },
            })
          }
        }
        break
      }

      case 'email.bounced': {
        if (data?.email_id) {
          const email = await prisma.email.findFirst({
            where: { messageId: data.email_id },
            select: { id: true, leadId: true, subject: true, sequenceEnrollmentId: true },
          })
          if (email) {
            await prisma.email.update({
              where: { id: email.id },
              data: { bouncedAt: new Date(), status: 'BOUNCED' },
            })

            // Mark enrollment as bounced
            if (email.sequenceEnrollmentId) {
              await prisma.sequenceEnrollment.update({
                where: { id: email.sequenceEnrollmentId },
                data: { status: 'BOUNCED', nextStepAt: null },
              })
            }

            await prisma.activity.create({
              data: {
                type: 'EMAIL_SENT',
                title: `Email bounced: ${email.subject}`,
                description: data.bounce_type || 'Hard bounce',
                leadId: email.leadId,
              },
            })
          }
        }
        break
      }

      case 'email.complained': {
        // Spam complaint â€” treat as unsubscribe
        if (data?.email_id) {
          const email = await prisma.email.findFirst({
            where: { messageId: data.email_id },
            select: { leadId: true },
          })
          if (email) {
            await prisma.lead.update({
              where: { id: email.leadId },
              data: { status: 'UNSUBSCRIBED', doNotContact: true },
            })
            await prisma.sequenceEnrollment.updateMany({
              where: { leadId: email.leadId, status: 'ACTIVE' },
              data: { status: 'UNSUBSCRIBED', nextStepAt: null },
            })
          }
        }
        break
      }

      default:
        console.log(`Unhandled Resend event: ${type}`)
    }

    return NextResponse.json({ received: true })
  } catch (error) {
    console.error('Resend webhook error:', error)
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 })
  }
}
