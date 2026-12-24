import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { marketingFonts } from '@/components/marketing/fonts'
import s from '@/components/marketing/marketing.module.css'
import { getSession } from '@/lib/auth-helpers'
import { StartFlow } from './start-flow'

const title = 'Get 30 days of social media posts for your business'
const description = 'Enter your website. We plan a month of posts and write the first 3, free. No account needed to see them.'

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/build-my-posts' },
  openGraph: { type: 'website', url: '/build-my-posts', title, description },
}

export default async function StartPage({ searchParams }: { searchParams: { website?: string | string[] } }) {
  if (await getSession()) redirect('/dashboard/planner')
  return (
    <div className={`${marketingFonts} ${s.root} flex min-h-screen flex-col bg-white`}>
      <header className={s.navWrap} style={{ position: 'static' }}>
        <div className={`${s.container} ${s.nav}`}>
          <Link className={s.brand} href="/" aria-label="GrowZen AI home">
            <span className={s.brandMark}>G</span>
            <span>growzen<small>AI-POWERED GROWTH</small></span>
          </Link>
          <Link href="/auth/login?next=/dashboard/planner" className="text-sm font-semibold text-white hover:underline">Sign in</Link>
        </div>
      </header>
      <StartFlow website={typeof searchParams.website === 'string' ? searchParams.website.slice(0, 500) : ''} />
      <footer className="mt-auto border-t px-5 py-6 text-center text-xs text-gray-500">
        <Link href="/privacy" className="underline underline-offset-2">Privacy Policy</Link>
        <span className="mx-2">·</span>
        <Link href="/contact" className="underline underline-offset-2">Contact us</Link>
      </footer>
    </div>
  )
}
