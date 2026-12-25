import { NextResponse } from 'next/server'
import { getProcessorScope, isPlannerPostingOn } from '@/lib/cron-auth'
import { processDueSocialPosts } from '@/lib/social/service'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

// POST /api/planner/process - The schedule in vercel.json calls this to publish planner posts that are due.
// It does nothing until PLANNER_AUTO_POSTING is "true".
export async function POST(request: Request) {
  const scope = await getProcessorScope(request)
  if (!scope?.scheduler) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!isPlannerPostingOn()) return NextResponse.json({ data: { on: false, processed: 0 } })
  try {
    const { processed } = await processDueSocialPosts({ kind: 'planner', limit: 200 })
    return NextResponse.json({ data: { on: true, processed } })
  } catch (error) {
    console.error('Error publishing planner posts:', error)
    return NextResponse.json({ error: 'Failed to publish planner posts' }, { status: 500 })
  }
}
