import { NextResponse } from 'next/server'
import { getProcessorScope } from '@/lib/cron-auth'
import { processDueSocialPosts } from '@/lib/social/service'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

async function handle(request: Request) {
  try {
    // The scheduler processes every org; a signed-in user only their own.
    // Planner posts have their own schedule and switch, in /api/planner/process.
    const scope = await getProcessorScope(request)
    if (!scope) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const processed = await processDueSocialPosts(
      scope.scheduler ? { kind: 'social' } : { organizationId: scope.organizationId },
    )
    return NextResponse.json({ data: { processed } })
  } catch (error) {
    console.error('Error processing social posts:', error)
    return NextResponse.json({ error: 'Failed to process social posts' }, { status: 500 })
  }
}

export const GET = handle
export const POST = handle
