import { NextResponse } from 'next/server'
import { drawTrialCard } from '@/lib/planner/trial'

export const dynamic = 'force-dynamic'
export const maxDuration = 30

// GET /api/start/picture/0 - The picture of a post in this visitor's free plan
export async function GET(_request: Request, { params }: { params: { index: string } }) {
  try {
    const picture = /^\d$/.test(params.index) ? await drawTrialCard(Number(params.index)) : null
    if (!picture) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    return new NextResponse(new Uint8Array(picture), {
      headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=600' },
    })
  } catch (error) {
    console.error('Error drawing a free plan picture:', error)
    return NextResponse.json({ error: 'Failed to load picture' }, { status: 500 })
  }
}
