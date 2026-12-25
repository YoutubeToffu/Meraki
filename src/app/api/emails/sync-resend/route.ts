import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getRequiredSession, handleAuthError } from '@/lib/auth-helpers'
import { decryptSecret } from '@/lib/email-config'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const PAGE_SIZE = 100
const MAX_PAGES = 30 // up to 3000 emails per sync; re-run to continue
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

const STATUS_BY_EVENT: Record<string, 'SENT' | 'DELIVERED' | 'OPENED' | 'CLICKED' | 'BOUNCED' | 'FAILED'> = {
  sent: 'SENT',
  delivered: 'DELIVERED',
  opened: 'OPENED',
  clicked: 'CLICKED',
  bounced: 'BOUNCED',
  complained: 'BOUNCED',
  failed: 'FAILED',
}

function extractEmail(value: string): string {
  const m = value.match(/<([^>]+)>/)
  return (m ? m[1] : value).trim().toLowerCase()
}

// POST /api/emails/sync-resend - import emails already sent through Resend into the system
export async function POST() {
  try {
    const session = await getRequiredSession('crm')
    const orgId = (session.user as any).organizationId

    const config = await prisma.emailConfig.findUnique({ where: { organizationId: orgId } })
    if (!config) {
      return NextResponse.json({ error: 'Email is not configured. Add your Resend API key in Settings.' }, { status: 400 })
    }
    const apiKey = decryptSecret(config.apiKeyEnc)

    const leads = await prisma.lead.findMany({
      where: { organizationId: orgId },
      select: { id: true, email: true, status: true, lastContactedAt: true },
    })
    const leadByEmail = new Map(leads.map((l) => [l.email.toLowerCase(), l]))

    const enrollments = await prisma.sequenceEnrollment.findMany({
      where: { sequence: { organizationId: orgId } },
      orderBy: { enrolledAt: 'desc' },
      select: { id: true, leadId: true },
    })
    const enrollmentByLead = new Map<string, string>()
    for (const e of enrollments) if (!enrollmentByLead.has(e.leadId)) enrollmentByLead.set(e.leadId, e.id)

    let fetched = 0
    let imported = 0
    let skipped = 0
    const unmatched = new Set<string>()
    const touchedLeads = new Map<string, Date>()
    let after: string | undefined

    for (let page = 0; page < MAX_PAGES; page++) {
      const url = new URL('https://api.resend.com/emails')
      url.searchParams.set('limit', String(PAGE_SIZE))
      if (after) url.searchParams.set('after', after)

      const res = await fetch(url, { headers: { Authorization: `Bearer ${apiKey}` } })
      if (!res.ok) {
        const text = await res.text()
        const restricted = res.status === 401 && text.includes('restricted_api_key')
        return NextResponse.json(
          {
            error: restricted
              ? 'Your Resend API key is "Sending access" only, so it cannot read past emails. Create a "Full access" key in Resend, save it in Settings → Email, then sync again.'
              : `Resend API error (${res.status}): ${text.slice(0, 200)}`,
            fetched,
            imported,
            skipped,
          },
          { status: 502 }
        )
      }
      const json: any = await res.json()
      const items: any[] = json.data || []
      if (items.length === 0) break
      fetched += items.length

      const known = await prisma.email.findMany({
        where: { messageId: { in: items.map((i) => i.id) } },
        select: { messageId: true },
      })
      const knownIds = new Set(known.map((k) => k.messageId))

      for (const item of items) {
        if (knownIds.has(item.id)) {
          skipped++
          continue
        }
        const recipients: string[] = Array.isArray(item.to) ? item.to : [item.to]
        const lead = recipients.map((r) => leadByEmail.get(extractEmail(String(r)))).find(Boolean)
        if (!lead) {
          unmatched.add(extractEmail(String(recipients[0] ?? '')))
          continue
        }

        const sentAt = new Date(item.created_at)
        const status = STATUS_BY_EVENT[item.last_event] || 'SENT'
        await prisma.email.create({
          data: {
            subject: item.subject || '(no subject)',
            body: '',
            status,
            sentAt,
            messageId: item.id,
            leadId: lead.id,
            sequenceEnrollmentId: enrollmentByLead.get(lead.id) ?? null,
            ...(status === 'BOUNCED' ? { bouncedAt: sentAt } : {}),
          },
        })
        await prisma.activity.create({
          data: {
            type: 'EMAIL_SENT',
            title: `Email sent: ${item.subject || '(no subject)'}`,
            leadId: lead.id,
            metadata: { source: 'resend-sync', messageId: item.id },
            createdAt: sentAt,
          },
        })
        const prev = touchedLeads.get(lead.id)
        if (!prev || sentAt > prev) touchedLeads.set(lead.id, sentAt)
        imported++
      }

      if (!json.has_more) break
      after = items[items.length - 1].id
      await sleep(600) // Resend rate limit is 2 req/s
    }

    for (const [leadId, sentAt] of Array.from(touchedLeads)) {
      const lead = leads.find((l) => l.id === leadId)!
      await prisma.lead.update({
        where: { id: leadId },
        data: {
          ...(!lead.lastContactedAt || lead.lastContactedAt < sentAt ? { lastContactedAt: sentAt } : {}),
          ...(lead.status === 'NEW' ? { status: 'DM_SENT' } : {}),
        },
      })
    }

    return NextResponse.json({
      fetched,
      imported,
      skipped,
      leadsUpdated: touchedLeads.size,
      unmatchedRecipients: Array.from(unmatched).slice(0, 50),
      unmatchedCount: unmatched.size,
    })
  } catch (error) {
    return handleAuthError(error)
  }
}
