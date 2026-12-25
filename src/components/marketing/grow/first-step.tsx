'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { GROW, type GrowId } from '@/lib/grow'
import g from './grow.module.css'

const problems: { problem: string; first: string; how: string; page: GrowId }[] = [
  { problem: 'New customers don’t find me', first: 'Search Google for what you sell and your town. If you are not on the first page, start with your website’s title and your Google profile.', how: 'See how we help you get found', page: 'visibility' },
  { problem: 'People ask, then go quiet', first: 'Count last month’s inquiries and how many you answered the same day. The ones you didn’t are the quickest to win back.', how: 'See how we follow up', page: 'automation' },
  { problem: 'Customers buy once', first: 'Pick ten happy customers from last year and write to each of them.', how: 'See how we bring customers back', page: 'customers' },
  { problem: 'I have no time to post', first: 'Write down the five questions customers ask you most. Each answer is a post.', how: 'See a month of posts', page: 'posts' },
]

/** Asks what the visitor's problem is and answers with something they can do today. */
export function FirstStep() {
  const [chosen, setChosen] = useState(0)
  const answer = problems[chosen]
  return (
    <div className={g.panel}>
      <h2>What is hardest right now?</h2>
      <div className={g.choices} role="group" aria-label="What is hardest right now">
        {problems.map(({ problem }, index) => (
          <button key={problem} type="button" aria-pressed={index === chosen} onClick={() => setChosen(index)}>{problem}</button>
        ))}
      </div>
      <div className={g.answer} aria-live="polite">
        <strong>Do this first</strong>
        <p>{answer.first}</p>
        <Link href={GROW[answer.page].href}>{answer.how} <ArrowRight size={16} aria-hidden="true" /></Link>
      </div>
    </div>
  )
}
