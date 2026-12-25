import { NextResponse } from 'next/server'
import { z } from 'zod'
import { handleAuthError } from '@/lib/auth-helpers'
import { canCompose, forbidden, getSocialContext } from '@/lib/social/auth'
import { SOCIAL_PLATFORMS } from '@/lib/social/platforms'
import { AiNotConfiguredError, TONES, generateSocialContent } from '@/lib/social/ai'

export const dynamic = 'force-dynamic'

const schema = z.object({
  topic: z.string().trim().min(3).max(500),
  sourceText: z.string().trim().max(20000).optional(),
  tone: z.enum(TONES).default('professional'),
  platforms: z.array(z.enum(SOCIAL_PLATFORMS)).min(1).max(10),
})

// POST /api/social/generate - Draft a master post plus per-platform variants
export async function POST(request: Request) {
  try {
    const ctx = await getSocialContext('earlier')
    if (!canCompose(ctx)) return forbidden()

    const input = schema.parse(await request.json())
    const data = await generateSocialContent(input)
    return NextResponse.json({ data })
  } catch (error) {
    if (error instanceof AiNotConfiguredError) {
      return NextResponse.json({ error: error.message }, { status: 503 })
    }
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message || 'Invalid input' }, { status: 400 })
    }
    try { return handleAuthError(error) } catch {}
    console.error('Error generating social content:', error)
    return NextResponse.json({ error: 'Failed to generate content' }, { status: 500 })
  }
}
