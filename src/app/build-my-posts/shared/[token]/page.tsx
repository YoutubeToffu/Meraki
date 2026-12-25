import { cache } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import s from '@/components/marketing/marketing.module.css'
import { getSession } from '@/lib/auth-helpers'
import { sharedPath } from '@/lib/planner/share-path'
import { describeTrial, sharedTrial } from '@/lib/planner/trial'
import { PlanFrame } from '../../frame'
import { PlanPosts } from '../../plan-posts'
import { KeepPlan } from './keep-plan'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ token: string }> }
const load = cache(async (token: string) => describeTrial(await sharedTrial(token)))

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const plan = await load(params.token)
  const title = plan ? `Social media posts for ${plan.name}` : 'This plan is no longer here'
  const description = plan ? `See ${plan.posts.length} posts written for ${plan.name}, and a month of ideas.` : undefined
  const url = sharedPath(params.token)
  return {
    title,
    description,
    // Only people with the link should find it
    robots: { index: false, follow: false },
    alternates: { canonical: url },
    openGraph: { type: 'website', url, title, description, ...(plan ? { images: [{ url: `${url}/picture/0`, width: 1080, height: 1080 }] } : {}) },
    twitter: { card: 'summary_large_image', title, description, ...(plan ? { images: [`${url}/picture/0`] } : {}) },
  }
}

export default async function SharedPlanPage(props: Props) {
  const params = await props.params
  const [plan, session] = await Promise.all([load(params.token), getSession()])
  return (
    <PlanFrame source="shared-plan" signIn={!session}>
      {plan ? (
        <main className="mx-auto w-full max-w-6xl px-5 py-10 sm:py-14">
          <h1 className="text-3xl sm:text-4xl">Social media posts for {plan.name}</h1>
          <p className="mt-3 text-gray-600">
            {plan.posts.length} sample posts and {plan.topics.length} more ideas, made with GrowZen AI. Nothing has been posted anywhere.
          </p>
          <PlanPosts plan={plan} pictures={`${sharedPath(params.token)}/picture`}>
            {session ? (
              <p className="rounded-2xl border bg-gray-50 p-5 text-sm text-gray-600">You are signed in. People you send this link to see a button here to keep the plan.</p>
            ) : <KeepPlan token={params.token} name={plan.name} />}
          </PlanPosts>
        </main>
      ) : (
        <main className={`${s.hero} flex flex-1 items-center px-5 py-16`}>
          <div className="relative z-10 mx-auto max-w-xl text-center">
            <h1 className="!text-3xl sm:!text-4xl">This plan is no longer here</h1>
            <p className="text-[#c2cbe2]">It may have been saved to an account, or be more than 14 days old. You can make a new one for your business in a minute or two.</p>
            <Link href="/build-my-posts" className={`${s.btn} ${s.btnPrimary}`}>Build my posts</Link>
          </div>
        </main>
      )}
    </PlanFrame>
  )
}
