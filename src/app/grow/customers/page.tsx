import type { Metadata } from 'next'
import { Star } from 'lucide-react'
import { Goals, GrowHero, GrowPage, Points, ProductAction, ProductCard, Section, TryPosts } from '@/components/marketing/grow/grow-page'
import g from '@/components/marketing/grow/grow.module.css'
import { GROW } from '@/lib/grow'

const title = 'Bring your customers back'
const description = 'Stay in touch with emails, answer your Google reviews and post regularly, so customers think of you next time.'

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/grow/customers' },
  openGraph: { type: 'website', url: '/grow/customers', title, description },
}

const moments = [
  { title: 'Right after they buy', text: 'Send a short thank-you email. Ask how it went while they still remember.' },
  { title: 'When they leave a review', text: 'Answer it, good or bad. New customers read your replies too.' },
  { title: 'In the weeks between', text: 'Keep posting tips and news, so your name is the one they remember.' },
  { title: 'When it is time again', text: 'Write to the people who bought last season, all in one go.' },
]

export default function GrowCustomersPage() {
  return (
    <GrowPage>
      <GrowHero
        title={<>Give customers a reason <em>to come back.</em></>}
        text="The people who already bought from you are the easiest to win again. We help you stay in touch without spending your evenings on it."
        action={<ProductAction product="crm" />}
      >
        <figure className={g.notes}>
          <div>
            <small>Email, three days later</small>
            <p>Hi Dana, how did the cake go down? If you tell us the next birthday, we will save you a spot.</p>
          </div>
          <div>
            <small>Google review from Tom</small>
            <span className={g.stars} role="img" aria-label="5 out of 5 stars">{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={17} aria-hidden="true" />)}</span>
            <p>Best sourdough in town.</p>
            <p className={g.reply}><b>Your reply</b> Thank you, Tom! The seeded loaf is back this Friday. We will keep one warm for you.</p>
          </div>
          <div>
            <small>Post on Friday</small>
            <p>Skip the fridge. A paper bag on the counter keeps the crust just right.</p>
          </div>
          <figcaption>Examples for a made-up bakery</figcaption>
        </figure>
      </GrowHero>

      <Section title="Four good moments to say hello">
        <Points items={moments} />
      </Section>
      <Section title="Pick what fits" text="Each one is its own monthly plan. Start with one and add another when you need it." pale>
        <div className={g.three}>
          <ProductCard product="crm" href={GROW.automation.href} />
          <ProductCard product="search" href={GROW.visibility.href} />
          <ProductCard product="social" href={GROW.posts.href} />
        </div>
      </Section>
      <Goals except="customers" />
      <TryPosts text="Posting regularly is the simplest way to stay in mind. See what we would write for your business." />
    </GrowPage>
  )
}
