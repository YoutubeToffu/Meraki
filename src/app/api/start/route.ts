import { z } from 'zod'
import { openRoute } from '@/lib/planner/http'
import { websiteAddress } from '@/lib/planner/scan'
import { currentTrial, describeTrial, forgetTrial, startTrial } from '@/lib/planner/trial'
import { cleanSource } from '@/lib/promotions'
import { isSiteOwner } from '@/lib/site-owner'

export const dynamic = 'force-dynamic'
export const maxDuration = 90

const timezone = z.string().max(60).default('UTC')
const schema = z.union([
  z.object({ url: websiteAddress, timezone }),
  z.object({
    name: z.string().trim().min(2, 'Enter your business name').max(120),
    description: z.string().trim().min(10, 'Write a sentence about what your business does').max(1000),
    timezone,
  }),
])

// GET /api/start - The free plan this visitor already made, or null
export async function GET() {
  return openRoute(async () => describeTrial(await currentTrial()))
}

// POST /api/start - Read a website, before sign-up
export async function POST(request: Request) {
  return openRoute(async () => {
    const body = await request.json()
    // Checked one by one, because a union hides the helpful message
    const input = typeof body?.url === 'string' ? schema.options[0].parse(body) : schema.options[1].parse(body)
    return startTrial(input, { source: cleanSource(body.source), owner: await isSiteOwner() })
  })
}

// DELETE /api/start - Start again with another website
export async function DELETE() {
  return openRoute(async () => forgetTrial())
}
