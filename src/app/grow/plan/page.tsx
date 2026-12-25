import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { FirstStep } from '@/components/marketing/grow/first-step'
import { Goals, GrowHero, GrowPage, Points, Section, TryPosts } from '@/components/marketing/grow/grow-page'
import g from '@/components/marketing/grow/grow.module.css'
import s from '@/components/marketing/marketing.module.css'
import { contactAbout } from '@/lib/grow'

const title = 'Find the first thing to fix in your business'
const description = 'Tell us what is hardest right now and get a first step you can take today. Then talk it through with us if you like.'

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/grow/plan' },
  openGraph: { type: 'website', url: '/grow/plan', title, description },
}

const call = [
  { title: 'Tell us about your business', text: 'Fill in a short form. It takes about two minutes.' },
  { title: 'We talk', text: 'We look at how customers find you today, what happens to their inquiries and what to fix first.' },
  { title: 'You decide', text: 'You know what we suggest and the exact price before any work begins.' },
]

export default function GrowPlanPage() {
  return (
    <GrowPage>
      <GrowHero
        title={<>Fix one thing first. <em>Then the next.</em></>}
        text="You don’t need to do everything at once. Pick what is hardest right now and get a first step you can take today."
        action={
          <div className={g.action}>
            <Link className={`${s.btn} ${s.btnPrimary}`} href={contactAbout('plan')}>Book a call <ArrowRight size={18} aria-hidden="true" /></Link>
            <span>Tell us about your business and we’ll email you to find a time.</span>
          </div>
        }
      >
        <FirstStep />
      </GrowHero>

      <Section title="What happens when you book a call">
        <Points items={call} numbered />
      </Section>
      <Goals except="plan" title="Already know what you need?" />
      <TryPosts />
    </GrowPage>
  )
}
