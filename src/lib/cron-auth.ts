import { timingSafeEqual } from 'crypto'
import { getSession } from '@/lib/auth-helpers'

// Vercel also runs schedules on preview deployments, which can share production data and keys.
function isScheduler(request: Request): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret) return false
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production') return false
  const a = Buffer.from(request.headers.get('authorization') || '')
  const b = Buffer.from(`Bearer ${secret}`)
  return a.length === b.length && timingSafeEqual(a, b)
}

// Whether due emails go out by themselves. Without a schedule and its key, someone has to press the button.
export function isAutomaticSendingOn(): boolean {
  if (process.env.HAS_SEND_SCHEDULE !== 'true' || !process.env.CRON_SECRET) return false
  return !process.env.VERCEL_ENV || process.env.VERCEL_ENV === 'production'
}

// Whether approved planner posts go out by themselves at their planned time. It has its own switch,
// so it can be on while automatic emails are off.
export function isPlannerPostingOn(): boolean {
  if (process.env.PLANNER_AUTO_POSTING !== 'true') return false
  if (process.env.HAS_PLANNER_SCHEDULE !== 'true' || !process.env.CRON_SECRET) return false
  return !process.env.VERCEL_ENV || process.env.VERCEL_ENV === 'production'
}

// Whether paying customers' checks run again every week by themselves.
export function areWeeklyChecksOn(): boolean {
  if (process.env.HAS_VISIBILITY_SCHEDULE !== 'true' || !process.env.CRON_SECRET) return false
  return !process.env.VERCEL_ENV || process.env.VERCEL_ENV === 'production'
}

export type ProcessorScope = { scheduler: true } | { scheduler: false; organizationId: string }

// Who may run a background processor: the scheduler (every organization) or a
// signed-in user (their own organization only). Returns null for anyone else.
export async function getProcessorScope(request: Request): Promise<ProcessorScope | null> {
  if (isScheduler(request)) return { scheduler: true }
  const session = await getSession()
  const organizationId = (session?.user as { organizationId?: string } | undefined)?.organizationId
  return organizationId ? { scheduler: false, organizationId } : null
}
