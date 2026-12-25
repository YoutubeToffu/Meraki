import { z } from 'zod'
import { openRoute } from '@/lib/planner/http'
import { copySharedTrial } from '@/lib/planner/trial'
import { cleanSource } from '@/lib/promotions'

export const dynamic = 'force-dynamic'

const schema = z.object({ token: z.string().max(200), source: z.string().max(200).optional() })

// POST /api/start/shared - Give this visitor their own copy of a shared plan, so they can save it
export async function POST(request: Request) {
  return openRoute(async () => {
    const { token, source } = schema.parse(await request.json())
    await copySharedTrial(token, cleanSource(source))
  })
}
