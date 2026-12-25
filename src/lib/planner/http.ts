import { NextResponse } from 'next/server'
import { z } from 'zod'
import { LockedError } from '@/lib/access'
import { AuthError } from '@/lib/auth-helpers'
import type { Area } from '@/lib/products'
import { getSocialContext, type SocialContext } from '@/lib/social/auth'
import { AiNotConfiguredError } from '@/lib/social/ai'
import { PlannerError } from '@/lib/planner/service'
import { WebsiteError } from '@/lib/website'

const fail = (error: string, status: number) => NextResponse.json({ error }, { status })

// Runs a planner route for the signed-in user. The area says which product it belongs to, if any.
export function plannerRoute(run: (ctx: SocialContext) => Promise<unknown>, area?: Area) {
  return openRoute(async () => run(await getSocialContext(area)))
}

// The same for the pages of "Get found on Google".
export const searchRoute = (run: (ctx: SocialContext) => Promise<unknown>) => plannerRoute(run, 'search-trial')

// Runs a route anyone can call and turns errors into plain messages.
export async function openRoute(run: () => Promise<unknown>) {
  try {
    const data = await run()
    return NextResponse.json({ data: data ?? null })
  } catch (error) {
    if (error instanceof AuthError) return fail('Unauthorized', 401)
    if (error instanceof LockedError) return fail(error.message, 402)
    if (error instanceof PlannerError) return fail(error.message, error.status)
    if (error instanceof WebsiteError) return fail(error.message, 422)
    if (error instanceof AiNotConfiguredError) return fail('Writing with AI is not set up on this server yet.', 503)
    if (error instanceof z.ZodError) return fail(error.issues[0]?.message || 'Please check what you entered', 400)
    console.error('Planner error:', error)
    return fail('Something went wrong. Please try again.', 500)
  }
}
