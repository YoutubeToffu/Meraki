import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

async function recordOpen(trackingId: string) {
  const { count } = await prisma.email.updateMany({
    where: { trackingId, openedAt: null },
    data: { openedAt: new Date() },
  })
  if (count === 0) return
  // A click or reply says more than an open, so keep those
  await prisma.email.updateMany({
    where: { trackingId, status: { in: ['SENT', 'DELIVERED'] } },
    data: { status: 'OPENED' },
  })
  const email = await prisma.email.findUniqueOrThrow({ where: { trackingId }, select: { leadId: true, subject: true } })
  await prisma.activity.create({
    data: { type: 'EMAIL_OPENED', title: `Email opened: ${email.subject}`, leadId: email.leadId },
  })
}

// GET /api/track/open/[trackingId] — 1x1 tracking pixel
export async function GET(request: Request, props: { params: Promise<{ trackingId: string }> }) {
  const params = await props.params
  const { trackingId } = params

  try {
    await recordOpen(trackingId)
  } catch (err) {
    console.error('Track open error:', err) // the picture must load anyway
  }

  // Return 1x1 transparent GIF
  const pixel = Buffer.from(
    'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
    'base64'
  )
  return new Response(pixel, {
    headers: {
      'Content-Type': 'image/gif',
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0',
    },
  })
}
