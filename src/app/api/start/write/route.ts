import { openRoute } from '@/lib/planner/http'
import { writeTrial } from '@/lib/planner/trial'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

// POST /api/start/write - Plan the month and write the first posts
export async function POST() {
  return openRoute(() => writeTrial())
}
