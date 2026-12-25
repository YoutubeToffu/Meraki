import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { sentLink } from '@/lib/outreach-email'

export const dynamic = 'force-dynamic'

async function recordClick(trackingId: string, email: { leadId: string; subject: string }, hostname: string) {
  const { count } = await prisma.email.updateMany({
    where: { trackingId, clickedAt: null },
    data: { clickedAt: new Date() },
  })
  if (count === 0) return
  // A reply says more than a click, so keep it
  await prisma.email.updateMany({
    where: { trackingId, status: { in: ['SENT', 'DELIVERED', 'OPENED'] } },
    data: { status: 'CLICKED' },
  })
  await prisma.activity.create({
    data: { type: 'EMAIL_CLICKED', title: `Link clicked: ${email.subject}`, description: hostname, leadId: email.leadId },
  })
}

// GET /api/track/click/[trackingId]?url=... — Records the click, then opens the link
export async function GET(request: Request, props: { params: Promise<{ trackingId: string }> }) {
  const params = await props.params
  const { trackingId } = params
  const url = new URL(request.url).searchParams.get('url')
  const email = url
    ? await prisma.email.findUnique({ where: { trackingId }, select: { leadId: true, subject: true, body: true } })
    : null
  // Only links from the email itself, so nobody can use our address to send people elsewhere
  const link = email && url && sentLink(email.body, url)
  if (!link || !URL.canParse(link)) return NextResponse.json({ error: 'Link not found' }, { status: 404 })

  const target = new URL(link)
  try {
    await recordClick(trackingId, email, target.hostname)
  } catch (err) {
    console.error('Track click error:', err) // the link must open anyway
  }

  return NextResponse.redirect(target.toString(), 302)
}
