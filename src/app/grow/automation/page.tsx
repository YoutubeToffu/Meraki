import type { Metadata } from 'next'
import { Goals, GrowHero, GrowPage, Offer, Points, ProductAction, Section, TryPosts } from '@/components/marketing/grow/grow-page'
import g from '@/components/marketing/grow/grow.module.css'

const title = 'Follow up on every inquiry'
const description = 'Collect inquiries from your website, keep them in one list and send follow-up emails you write once.'

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/grow/automation' },
  openGraph: { type: 'website', url: '/grow/automation', title, description },
}

const story = [
  { when: 'Tuesday, 8:40 pm', what: 'Maria asks for a quote on your website', detail: 'You are at dinner. Her name, email and question are saved in your list.' },
  { when: 'Wednesday morning', what: 'You send your first email', detail: 'You wrote it once. It uses her name, and one button sends every email that is due.' },
  { when: 'Friday', what: 'Your second email is due', detail: 'It is already written. Press the button and it goes out.' },
  { when: 'Monday, 10:00 am', what: 'Your visit is in your meetings', detail: 'With everything she told you in one place.' },
]

const parts = [
  { title: 'Forms for your website', text: 'Ask for what you need to know. Every answer goes straight into your list, not into a crowded inbox.' },
  { title: 'One list of possible customers', text: 'See who is new, who is waiting for you and who said yes.' },
  { title: 'Follow-ups you write once', text: 'Choose what starts them, such as a new form, and how many days to wait. When emails are due, one button sends them all.' },
]

export default function GrowAutomationPage() {
  return (
    <GrowPage>
      <GrowHero
        title={<>Keep every inquiry, <em>even when you’re busy.</em></>}
        text="Customers often go with whoever answers first. We keep every inquiry in one place and help you follow up on time."
        action={<ProductAction product="crm" />}
      >
        <figure className={g.story}>
          <ol>
            {story.map(({ when, what, detail }) => <li key={when}><small>{when}</small><strong>{what}</strong><p>{detail}</p></li>)}
          </ol>
          <figcaption>An example of how it works</figcaption>
        </figure>
      </GrowHero>

      <Section title="Less to remember, less to type">
        <Points items={parts} />
      </Section>
      <Offer product="crm" title="One place for your customers" text="Set it up once and use it from any phone or computer. You pay by the month and can stop at any time." />
      <Goals except="automation" />
      <TryPosts text="Let us take social media off your list too. See what we would write for your business." />
    </GrowPage>
  )
}
