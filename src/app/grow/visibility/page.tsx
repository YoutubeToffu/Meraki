import type { Metadata } from 'next'
import { Goals, GrowHero, GrowPage, Offer, Points, ProductAction, Section, TryPosts } from '@/components/marketing/grow/grow-page'
import g from '@/components/marketing/grow/grow.module.css'

const title = 'Get your business found on Google and ChatGPT'
const description = 'Find out what keeps customers from finding you, get the words to fix it, and have helpful articles written for your website.'

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/grow/visibility' },
  openGraph: { type: 'website', url: '/grow/visibility', title, description },
}

const parts = [
  { title: 'A weekly website check', text: 'We look at your website the way Google does and list what to fix, most important first. Where words are the problem, you get new ones to paste.' },
  { title: 'Articles people search for', text: 'We suggest questions your customers ask, write the answers and publish the ones you approve on your website or a blog we host.' },
  { title: 'What ChatGPT says about you', text: 'We ask it for a business like yours in your town, and show you who it names.' },
  { title: 'Replies to your reviews', text: 'We write a reply to each Google review. You read it, change it if you like, and send it.' },
]

export default function GrowVisibilityPage() {
  return (
    <GrowPage>
      <GrowHero
        title={<>Be the one they find <em>when they search.</em></>}
        text="Someone nearby is searching for what you sell. We show you what keeps them from finding you, and help you fix it."
        action={<ProductAction product="search" />}
      >
        <figure className={g.search}>
          <div className={g.searchBar}>birthday cakes trenton</div>
          <div className={g.result}>
            <span>Before</span>
            <small>rosasbakery.example</small>
            <strong>Home</strong>
            <p>Welcome to our website. Menu. About. Contact.</p>
          </div>
          <div className={`${g.result} ${g.after}`}>
            <span>After</span>
            <small>rosasbakery.example</small>
            <strong>Custom Birthday Cakes in Trenton | Rosa&apos;s Bakery</strong>
            <p>Birthday cakes baked to order in Trenton. Choose your flavor, order by Thursday and pick up on Saturday.</p>
          </div>
          <figcaption>Example for a made-up bakery</figcaption>
        </figure>
      </GrowHero>

      <Section title="Four ways to be easier to find">
        <Points items={parts} />
      </Section>
      <Offer product="search" title="One plan to get found" text="It keeps working every week, and you approve everything before it is published." />
      <Goals except="visibility" />
      <TryPosts text="People also find you on Facebook and Instagram. See what we would write for your business." />
    </GrowPage>
  )
}
