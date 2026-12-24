import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { createPlannerAccount, findUserByEmail } from '@/lib/accounts'
import { openRoute } from '@/lib/planner/http'
import { PlannerError } from '@/lib/planner/service'
import { currentTrial } from '@/lib/planner/trial'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const schema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address')),
  password: z.string().min(8, 'Use at least 8 characters for your password').max(200),
})

// POST /api/start/save - Create an account and move the free plan into it
export async function POST(request: Request) {
  return openRoute(async () => {
    const { email, password } = schema.parse(await request.json())
    if ((await currentTrial())?.status !== 'READY') throw new PlannerError('Your plan was not found. Please start again.', 404)
    if (await findUserByEmail(email)) throw new PlannerError('You already have an account with this email. Please sign in.', 409)
    await createPlannerAccount({ email, name: null, password: await bcrypt.hash(password, 12) })
  })
}
