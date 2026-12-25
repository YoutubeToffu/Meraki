import { NextResponse } from 'next/server'
import { getProcessorScope } from '@/lib/cron-auth'
import { runWeeklyChecks } from '@/lib/visibility/service'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

// GET /api/visibility/process - Weekly checks for paying customers. Only the scheduler may call it.
// It starts no new check after 2 minutes, because the last one can take almost 3.
export async function GET(request: Request) {
  const scope = await getProcessorScope(request)
  if (!scope?.scheduler) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  return NextResponse.json({ data: { finished: await runWeeklyChecks(2 * 60 * 1000) } })
}
