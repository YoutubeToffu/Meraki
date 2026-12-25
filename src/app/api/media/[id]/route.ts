import { NextResponse } from 'next/server'
import { getMedia } from '@/lib/planner/media'

export const dynamic = 'force-dynamic'
export const maxDuration = 30

// GET /api/media/:id.jpg - Public, because social networks fetch the picture from here when a post goes out
export async function GET(_request: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  try {
    const media = await getMedia(params.id.replace(/\.\w+$/, ''))
    if (!media) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    return new NextResponse(new Uint8Array(media.data), {
      headers: {
        'Content-Type': media.mimeType,
        'Cache-Control': 'public, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (error) {
    console.error('Error serving picture:', error)
    return NextResponse.json({ error: 'Failed to load picture' }, { status: 500 })
  }
}
