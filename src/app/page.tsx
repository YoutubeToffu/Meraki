import type { Metadata } from 'next'
import Link from 'next/link'
import {
  ArrowDown, ArrowRight, ArrowUpRight, Briefcase, Building2, CalendarCheck, Check, HeartHandshake,
  MessageCircle, Scissors, Search, ShoppingBag, Utensils, Wrench,
} from 'lucide-react'
import { marketingFonts } from '@/components/marketing/fonts'
import s from '@/components/marketing/marketing.module.css'
import { RevealOnScroll } from '@/components/marketing/reveal-on-scroll'
import { SiteFooter, SiteHeader } from '@/components/marketing/site-shell'
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE } from '@/lib/site'

export const metadata: Metadata = {
  title: { absolute: SITE_TITLE },
  description: SITE_DESCRIPTION,
  alternates: { canonical: '/' },
  openGraph: { type: 'website', siteName: SITE_NAME, locale: 'en_US', url: '/', title: SITE_TITLE, description: SITE_DESCRIPTION },
  twitter: { card: 'summary_large_image', title: SITE_TITLE, description: SITE_DESCRIPTION },
}

const journey = [
  { icon: Search, when: 'Tue 9:38 pm', title: 'Finds you on Google', text: 'Searches "AC repair near me"' },
  { icon: MessageCircle, when: 'Tue 9:40 pm', title: 'Gets an answer', text: '"Yes, we can come Thursday morning."' },
  { icon: CalendarCheck, when: 'Wed 10:15 am', title: 'Books the job', text: 'After one friendly follow-up' },
]

const promises = ['You approve everything first', 'Real people own your plan', 'Set up in four weeks', 'No obligation to continue']

const gaps = [
  { problem: 'People nearby search, but find a competitor first.', fix: 'We improve your website, local search and Google Business Profile so you are easier to find and choose.' },
  { problem: 'Messages arrive after hours and wait until morning.', fix: 'An AI assistant answers common questions right away and passes the rest to you.' },
  { problem: 'Quotes go out, then nobody follows up.', fix: 'Polite reminders go out on time, so fewer good leads go cold.' },
  { problem: 'You pay for marketing without knowing what works.', fix: 'One plain monthly report shows where your inquiries came from.' },
]

const services = [
  { icon: Search, title: 'Get found', text: 'Show up when local customers are looking, and give them a clear reason to pick you.', items: ['A website that turns visits into calls', 'Local search and Google Business Profile', 'Social media and paid ads'] },
  { icon: MessageCircle, title: 'Answer faster', text: 'Reply while people are still interested, even when you are busy with a customer.', items: ['AI assistant for common questions', 'Inquiries sorted by what they need', 'Appointment requests in one place'] },
  { icon: CalendarCheck, title: 'Book more', text: 'Keep every quote and inquiry moving, without having to remember who to call back.', items: ['Follow-up by email and text', 'Reminders for quotes and appointments', 'One simple list of every lead'] },
  { icon: HeartHandshake, title: 'Bring customers back', text: 'Turn a first visit into a regular customer who recommends you.', items: ['Review requests at the right time', 'Loyalty and win-back messages', 'Offers for quieter weeks'] },
]

const weeks = [
  { title: 'Understand', text: 'We learn your business, your customers and your local competitors.', get: 'A clear picture of where you lose customers' },
  { title: 'Plan', text: 'We choose the few changes most likely to help and agree them with you.', get: 'A short plan with priorities' },
  { title: 'Build', text: 'We prepare your pages, replies and follow-ups for you to review.', get: 'Everything ready for your approval' },
  { title: 'Launch', text: 'We switch it on, check that it works and show you what comes next.', get: 'A live system and a roadmap to keep' },
]

const industries = [
  { icon: Wrench, title: 'Home services', text: 'Answer new job requests while you are still on the last one.' },
  { icon: Scissors, title: 'Salons and wellness', text: 'Remind clients when they are due back, and fill last-minute gaps.' },
  { icon: Utensils, title: 'Restaurants and hospitality', text: 'Make your menu, hours and booking link easy to find.' },
  { icon: Building2, title: 'Real estate', text: 'Reply to every buyer quickly and stay in touch between viewings.' },
  { icon: Briefcase, title: 'Professional services', text: 'Turn referrals who look you up into booked consultations.' },
  { icon: ShoppingBag, title: 'Retail and education', text: 'Bring first-time buyers and students back at the right moment.' },
]

const plans = [
  {
    name: '30-Day Growth Sprint', term: 'One month, paid once', href: '/contact?plan=sprint', cta: 'Ask about the Sprint',
    text: 'The best place to start. We find the gaps, fix the most important ones and launch.',
    items: ['Customer and competitor research', 'A clear plan with priorities', 'First pages, replies and follow-ups', 'A roadmap that is yours to keep'],
  },
  {
    name: 'Growth Engine', term: 'Month by month', href: '/contact?plan=engine', cta: 'Ask about the Growth Engine',
    text: 'For after the Sprint, when you want us to keep running and improving it.',
    items: ['Search, content and campaigns run for you', 'Replies and follow-ups looked after', 'New ideas tested every month', 'A plain monthly report'],
  },
]

const faqs = [
  { q: 'Do I need to be good with technology?', a: 'No. We set everything up and explain it in plain words. You need an email address, a phone and a little time to approve things.' },
  { q: 'How much of my time will it take?', a: 'An introductory call, access to your website and business profiles, and quick feedback as we go. We handle the rest.' },
  { q: 'Will anything go out without my approval?', a: 'No. You approve the campaigns, the message wording and the answers your assistant can give before they are used.' },
  { q: 'Do you guarantee more customers?', a: 'No. Results depend on your market, offer and timing. We measure what we do and tell you honestly what worked and what did not.' },
  { q: 'What happens after the first 30 days?', a: 'You keep the plan, the wording and the roadmap, and can run them yourself. If you would like us to continue, you can move to the monthly Growth Engine. There is no obligation.' },
  { q: 'How much does it cost?', a: 'It depends on how much there is to do. A one-person salon and a company with three locations need different amounts of work. We talk first, then give you an exact price before anything begins.' },
]

const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map((faq) => ({ '@type': 'Question', name: faq.q, acceptedAnswer: { '@type': 'Answer', text: faq.a } })),
}

const horizons = [
  { title: 'Today', text: 'Your search presence, replies, bookings and follow-ups work together, so fewer customers slip away.' },
  { title: 'Next', text: 'Your system learns what your customers respond to and suggests what to do next.' },
  { title: 'The long view', text: 'Independent businesses compete with the biggest names in town, and grow on their own terms.' },
]

function BookCall() {
  return <Link className={`${s.btn} ${s.btnPrimary}`} href="/contact">Book a Call <ArrowUpRight size={18} aria-hidden="true" /></Link>
}

export default function HomePage() {
  return (
    <div className={`${marketingFonts} ${s.root} ${s.page}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      <SiteHeader themeToggle={false} />
      <main>
        <section className={s.hero} id="home">
          <div className={`${s.container} ${s.heroGrid}`}>
            <div>
              <span className={s.eyebrow}>AI growth partner for local businesses</span>
              <h1>Turn local searches into <em>paying customers.</em></h1>
              <p className={s.heroCopy}>We help your business get found, answer inquiries day and night, and follow up until people book. We set it up and run it with you, so you can focus on your work.</p>
              <div className={s.heroActions}>
                <BookCall />
                <a className={`${s.btn} ${s.btnGhost}`} href="#approach">See How It Works <ArrowDown size={18} aria-hidden="true" /></a>
              </div>
              <p className={s.heroNote}>No pressure, and no technical skills needed.</p>
            </div>
            <div className={s.heroVisual}>
              <div className={s.orbit} aria-hidden="true" />
              <div className={s.journey}>
                <p className={s.journeyTitle}><span className={s.brandMark} aria-hidden="true">G</span>How a search becomes a booking</p>
                <ol>
                  {journey.map((step) => (
                    <li key={step.title}>
                      <span className={s.floatIcon}><step.icon size={18} aria-hidden="true" /></span>
                      <div><strong>{step.title}</strong><span>{step.text}</span></div>
                      <time>{step.when}</time>
                    </li>
                  ))}
                </ol>
                <p className={s.journeyNote}>An example of how it works</p>
              </div>
            </div>
          </div>
        </section>

        <div className={s.trustStrip}>
          <ul className={`${s.container} ${s.trustInner}`}>
            {promises.map((promise) => <li key={promise}><Check size={18} aria-hidden="true" />{promise}</li>)}
          </ul>
        </div>

        <section className={`${s.section} ${s.challenge}`} id="value">
          <div className={s.container}>
            <div className={s.sectionHead} data-reveal="">
              <span className={s.eyebrow}>Why it matters</span>
              <h2>Good customers slip away in small gaps.</h2>
              <p>You are busy running the business. These are the places where interest is usually lost, and what we do about each one.</p>
            </div>
            <ul className={s.gaps}>
              {gaps.map((gap) => <li key={gap.problem} data-reveal=""><p>{gap.problem}</p><ArrowRight size={22} aria-hidden="true" /><p><strong>{gap.fix}</strong></p></li>)}
            </ul>
          </div>
        </section>

        <section className={`${s.section} ${s.services}`} id="solutions">
          <div className={s.container}>
            <div className={s.sectionHead} data-reveal="">
              <span className={s.eyebrow}>What we do</span>
              <h2>One partner, from first search to repeat visit.</h2>
              <p>Four parts that work together. Start with the one your business needs most.</p>
            </div>
            <div className={s.serviceGrid}>
              {services.map((service) => (
                <article key={service.title} className={s.serviceCard} data-reveal="">
                  <div className={s.serviceIcon}><service.icon size={24} aria-hidden="true" /></div>
                  <h3>{service.title}</h3>
                  <p>{service.text}</p>
                  <ul>{service.items.map((item) => <li key={item}><Check size={17} aria-hidden="true" />{item}</li>)}</ul>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className={`${s.section} ${s.approach}`} id="approach">
          <div className={s.container}>
            <div className={s.sectionHead} data-reveal="">
              <span className={s.eyebrow}>How it works</span>
              <h2>Up and running in four weeks.</h2>
              <p>AI does the heavy lifting. People make the decisions, and you approve what goes out.</p>
            </div>
            <ol className={s.steps}>
              {weeks.map((week, index) => (
                <li key={week.title} className={s.step} data-reveal="">
                  <span className={s.stepNum}>Week {index + 1}</span>
                  <h3>{week.title}</h3>
                  <p>{week.text}</p>
                  <p className={s.stepGet}><span>You get</span>{week.get}</p>
                </li>
              ))}
            </ol>
            <div className={s.stepsEnd}><BookCall /></div>
          </div>
        </section>

        <section className={`${s.section} ${s.industries}`} id="industries">
          <div className={s.container}>
            <div className={s.sectionHead} data-reveal="">
              <span className={s.eyebrow}>Who we help</span>
              <h2>Made for the way your business works.</h2>
              <p>A salon and a roofer lose customers in different places, so we start with yours.</p>
            </div>
            <div className={s.industryGrid}>
              {industries.map((industry) => <div key={industry.title} className={s.industry} data-reveal=""><div className={s.symbol}><industry.icon size={24} aria-hidden="true" /></div><h3>{industry.title}</h3><p>{industry.text}</p></div>)}
            </div>
          </div>
        </section>

        <section className={`${s.section} ${s.pricing}`} id="plans">
          <div className={s.container}>
            <div className={s.sectionHead} data-reveal="">
              <span className={s.eyebrow}>Ways to start</span>
              <h2>Start with one month. Continue if it helps.</h2>
              <p>You get an exact price before any work begins.</p>
            </div>
            <div className={s.plans}>
              {plans.map((plan, index) => (
                <article key={plan.name} className={`${s.plan} ${index === 0 ? s.planFirst : ''}`} data-reveal="">
                  <h3>{plan.name}{index === 0 && <span className={s.planTag}>Start here</span>}</h3>
                  <p className={s.term}>{plan.term}</p>
                  <p>{plan.text}</p>
                  <ul>{plan.items.map((item) => <li key={item}><Check size={18} aria-hidden="true" />{item}</li>)}</ul>
                  <Link className={`${s.btn} ${index === 0 ? s.btnPrimary : s.btnLine}`} href={plan.href}>{plan.cta}</Link>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className={`${s.section} ${s.faq}`} id="faq">
          <div className={`${s.container} ${s.faqGrid}`}>
            <div className={s.sectionHead}>
              <span className={s.eyebrow}>FAQ</span>
              <h2>Questions owners ask.</h2>
            </div>
            <div>
              {faqs.map((faq, index) => <details key={faq.q} open={index === 0}><summary>{faq.q}</summary><p>{faq.a}</p></details>)}
            </div>
          </div>
        </section>

        <section className={`${s.section} ${s.venture}`} id="about">
          <div className={s.container}>
            <div className={s.ventureCard} data-reveal="">
              <span className={s.eyebrow}>Our vision</span>
              <h2>Every local business deserves the growth team a big company has.</h2>
              <p>Large companies have had marketing, data and automation teams for years. AI now puts that within reach of the businesses on your street. That is what we are building, for the long term.</p>
              <div className={s.horizons}>
                {horizons.map((horizon) => <div key={horizon.title}><h3>{horizon.title}</h3><p>{horizon.text}</p></div>)}
              </div>
            </div>
          </div>
        </section>

        <section className={s.cta} id="contact">
          <div className={s.container} data-reveal="">
            <h2>Let&apos;s find where you are losing customers.</h2>
            <p>Tell us about your business. We&apos;ll talk through the gaps, what to fix first and whether we are the right fit.</p>
            <BookCall />
          </div>
        </section>
      </main>
      <SiteFooter />
      <RevealOnScroll />
    </div>
  )
}
