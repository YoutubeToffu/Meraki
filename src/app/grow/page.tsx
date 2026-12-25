import type { Metadata } from 'next'
import { Check } from 'lucide-react'
import { ExamplePosts } from '@/components/marketing/grow/example-posts'
import { Goals, GrowHero, GrowPage, Points, ProductCard, Section, TryPosts } from '@/components/marketing/grow/grow-page'
import g from '@/components/marketing/grow/grow.module.css'
import { WebsiteStart } from '@/components/marketing/website-start'

const title = 'A month of social posts, written for your business'
const description = 'Enter your website. GrowZen AI plans 30 days of posts and writes the first 3 with pictures, free. No account needed to see them.'

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/grow' },
  openGraph: { type: 'website', url: '/grow', title, description },
}

const steps = [
  { title: 'Enter your website', text: 'We read it to learn what you sell, who you serve and your colors. No website? Tell us what you do instead.' },
  { title: 'See your posts', text: 'In a minute or two you have a month of topics, with the first 3 posts written and designed.' },
  { title: 'Keep what you like', text: 'Make a free account to save your plan and change any word.' },
]

// An example month: five posts a week
const month: { topic: string; kind: 'Offer' | 'Tip' | 'Your story' | 'Question' }[] = [
  { topic: 'Order your birthday cake by Thursday', kind: 'Offer' },
  { topic: 'Warm sourdough, out at 7 am', kind: 'Your story' },
  { topic: 'How to keep bread fresh longer', kind: 'Tip' },
  { topic: 'Crust or crumb?', kind: 'Question' },
  { topic: 'Weekend box for four', kind: 'Offer' },
  { topic: 'Meet the 4 am team', kind: 'Your story' },
  { topic: 'Freeze a loaf the right way', kind: 'Tip' },
  { topic: 'Which filling should come back?', kind: 'Question' },
  { topic: 'Our starter has a name', kind: 'Your story' },
  { topic: 'Two coffees, two croissants', kind: 'Offer' },
  { topic: 'What to do with stale bread', kind: 'Tip' },
  { topic: 'How we shape a baguette', kind: 'Your story' },
  { topic: 'Cakes for the office', kind: 'Offer' },
  { topic: 'Sweet or savory breakfast?', kind: 'Question' },
  { topic: 'Cut a cake without crumbs', kind: 'Tip' },
  { topic: 'Where our flour comes from', kind: 'Your story' },
  { topic: 'Pre-order for the long weekend', kind: 'Offer' },
  { topic: 'Three breads for soup', kind: 'Tip' },
  { topic: 'Your first memory of fresh bread', kind: 'Question' },
  { topic: 'Saturday’s special loaf', kind: 'Offer' },
]
const WRITTEN = 3
const TINT = { Offer: g.offer, Tip: g.tip, 'Your story': g.told, Question: g.question }

const free = ['30 days of topics', 'First 3 posts written, with pictures', 'Change any word after you save them']

const questions = [
  { q: 'Do you post without asking me?', a: 'No. You read every post, change what you like and approve it before it goes out.' },
  { q: 'What if the posts don’t sound like me?', a: 'You can change every word. Look at your 3 free posts first and decide after that.' },
  { q: 'I don’t have a website. Can I still try it?', a: 'Yes. Tell us what you do and where, in a sentence or two.' },
  { q: 'Can I cancel?', a: 'Yes, at any time. You pay by the month.' },
]

export default function GrowPostsPage() {
  return (
    <GrowPage>
      <GrowHero
        title={<>A month of social posts, <em>written for you.</em></>}
        text="Tell us your website. We plan 30 days of posts for your business and write the first 3, with pictures, free."
        action={<WebsiteStart />}
      >
        <ExamplePosts />
      </GrowHero>

      <Section title="From your website to your first posts">
        <Points items={steps} numbered />
      </Section>

      <Section title="Know what to post, all month" text="Offers, tips, stories and questions, five days a week. This is an example month for a bakery." pale>
        <ol className={g.month}>
          {month.map(({ topic, kind }, index) => (
            <li key={topic} className={index < WRITTEN ? g.written : ''}>
              <span className={`${g.kind} ${TINT[kind]}`}>{kind}</span>
              <strong>{topic}</strong>
              {index < WRITTEN && <small>Written free</small>}
            </li>
          ))}
        </ol>
      </Section>

      <Section title="Pay only if you want the whole month">
        <div className={g.prices}>
          <div className={g.product}>
            <h3>Free</h3>
            <p className={g.price}><strong>$0</strong></p>
            <p>See if we get your business right.</p>
            <ul>
              {free.map((item) => <li key={item}><Check size={18} aria-hidden="true" />{item}</li>)}
            </ul>
          </div>
          <ProductCard product="social" />
        </div>
      </Section>

      <Section title="Good to know" pale>
        <dl className={g.questions}>
          {questions.map(({ q, a }) => <div key={q}><dt>{q}</dt><dd>{a}</dd></div>)}
        </dl>
      </Section>

      <Goals except="posts" title="Need more than posts?" />
      <TryPosts title="See your first 3 posts" />
    </GrowPage>
  )
}
