import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth-helpers'
import { isSiteOwner } from '@/lib/site-owner'
import { PlanFrame } from './frame'
import { StartFlow } from './start-flow'

const title = 'Get 30 days of social media posts for your business'
const description = 'Enter your website. We plan a month of posts and write the first 3, free. No account needed to see them.'

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/build-my-posts' },
  openGraph: { type: 'website', url: '/build-my-posts', title, description },
}

export default async function StartPage(props: { searchParams: Promise<{ website?: string | string[]; 'no-website'?: string | string[] }> }) {
  const searchParams = await props.searchParams
  // The people who run GrowZen AI make plans here to send to businesses
  const owner = await isSiteOwner()
  if (!owner && (await getSession())) redirect('/dashboard/planner')
  return (
    <PlanFrame signIn={!owner}>
      <StartFlow owner={owner} noWebsite={!!searchParams['no-website']} website={typeof searchParams.website === 'string' ? searchParams.website.slice(0, 500) : ''} />
    </PlanFrame>
  )
}
