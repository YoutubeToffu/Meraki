import { getSession } from '@/lib/auth-helpers'
import { openRoute } from '@/lib/planner/http'
import { cleanSource, countPromotion } from '@/lib/promotions'

export const dynamic = 'force-dynamic'

// POST /api/visit - Count one visit to the public pages
export async function POST(request: Request) {
  return openRoute(async () => {
    const body = await request.json().catch(() => null)
    // People who already have an account are not new visitors
    if (!(await getSession())) await countPromotion('visit', cleanSource(body?.source))
  })
}
