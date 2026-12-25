import { drawTrialCard, sharedTrial } from '@/lib/planner/trial'

export const dynamic = 'force-dynamic'
export const maxDuration = 30

// The picture of a post in a shared plan. It is outside /api so that link previews may load it.
export async function GET(_request: Request, { params }: { params: { token: string; index: string } }) {
  try {
    const picture = /^\d$/.test(params.index) ? await drawTrialCard(Number(params.index), await sharedTrial(params.token)) : null
    if (!picture) return new Response('Not found', { status: 404 })
    return new Response(new Uint8Array(picture), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=3600' } })
  } catch (error) {
    console.error('Error drawing a shared plan picture:', error)
    return new Response('Failed to load picture', { status: 500 })
  }
}
