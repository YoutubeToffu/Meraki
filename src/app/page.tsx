import type { Metadata } from 'next'
import Link from 'next/link'
import {
  ArrowDown, ArrowRight, ArrowUpRight, Bookmark, Briefcase, Building2, CalendarDays, Compass, Globe, HeartHandshake,
  Search, ShoppingBag, Utensils, Wand2, Wrench, Scissors,
} from 'lucide-react'
import { ExamplePosts } from '@/components/marketing/example-posts'
import { marketingFonts } from '@/components/marketing/fonts'
import s from '@/components/marketing/marketing.module.css'
import { RevealOnScroll } from '@/components/marketing/reveal-on-scroll'
import { SiteFooter, SiteHeader } from '@/components/marketing/site-shell'
import { WebsiteStart } from '@/components/marketing/website-start'
import { BUILD_POSTS } from '@/lib/planner/website-handover'
import { SITE_DESCRIPTION, SITE_NAME } from '@/lib/site'

const title = 'GrowZen AI | Grow Smarter. Grow Faster.'

export const metadata: Metadata = {
  title: { absolute: title },
  description: SITE_DESCRIPTION,
  keywords: ['AI growth partner', 'local business marketing', 'AI automation for small business', 'local SEO', 'customer retention'],
  alternates: { canonical: '/' },
  openGraph: { type: 'website', siteName: SITE_NAME, locale: 'en_US', url: '/', title, description: SITE_DESCRIPTION },
  twitter: { card: 'summary_large_image', title, description: SITE_DESCRIPTION },
}

const services = [
  { icon: Search, title: 'Digital Presence & Customer Acquisition', text: 'Make it easier for the right customers to discover your business and take the next step.', items: ['Website design', 'Local SEO', 'Google Business Profile', 'Social media', 'Paid advertising', 'Lead generation'], cta: 'Build your visibility' },
  { icon: Wand2, title: 'AI Automation & Customer Engagement', text: 'Respond faster, capture opportunities, and reduce repetitive work with intelligent systems.', items: ['AI assistants', 'Inquiry handling', 'Appointment workflows', 'CRM automation', 'Lead qualification', 'Email automation'], cta: 'Automate your business' },
  { icon: HeartHandshake, title: 'Customer Growth & Retention', text: 'Turn more inquiries into customers and create reasons for customers to come back.', items: ['Follow-up campaigns', 'Review management', 'Customer loyalty', 'Email and SMS', 'CRM workflows', 'Conversion optimization'], cta: 'Build lasting relationships' },
  { icon: Compass, title: 'Business Growth & Digital Strategy', text: 'Understand where to focus, choose the right tools, and build a practical path to growth.', items: ['Digital assessment', 'Growth planning', 'Competitor insights', 'Technology guidance', 'Process improvement', 'Performance reporting'], cta: 'Plan your next step' },
]

const challenges = [
  "Customers can't easily find you online",
  'Leads go cold when follow-ups are missed',
  'Too much time goes into repetitive tasks',
  'Marketing feels disconnected and hard to measure',
  'You need better visibility into what is working',
]

const steps = [
  { title: 'Understand', text: 'Learn about your business, customers, challenges, and goals.' },
  { title: 'Plan', text: 'Build a practical growth roadmap around your priorities.' },
  { title: 'Implement', text: 'Put the right marketing, AI, and automation systems to work.' },
  { title: 'Improve', text: 'Review performance, learn, and keep making progress.' },
]

const industries = [
  { icon: Wrench, title: 'Home Services', text: 'Help local customers find you and make it easier to respond to new inquiries.' },
  { icon: Scissors, title: 'Salons & Wellness', text: 'Support bookings, customer engagement, reviews, and repeat visits.' },
  { icon: Utensils, title: 'Restaurants & Hospitality', text: 'Strengthen local visibility, customer communication, and promotions.' },
  { icon: Building2, title: 'Real Estate', text: 'Organize inquiries, improve follow-up, and nurture prospective clients.' },
  { icon: Briefcase, title: 'Professional Services', text: 'Build credibility online and create a more consistent path from inquiry to client.' },
  { icon: ShoppingBag, title: 'Retail & Education', text: 'Reach the right audiences and create stronger customer journeys.' },
]

const reasons = [
  { title: 'Business-first thinking', text: 'Start with your goals and customer needs, not a list of tools or trends.' },
  { title: 'Practical use of AI', text: 'Apply AI where it can make work easier, improve responsiveness, or support better decisions.' },
  { title: 'Connected growth systems', text: 'Bring visibility, lead handling, customer engagement, and measurement together.' },
  { title: 'Clear communication', text: 'Know what is being worked on, why it matters, and how progress will be reviewed.' },
]

const postSteps = [
  { icon: Globe, title: 'Enter your website', text: 'We read it to learn what you sell, who you serve and your colors. No website? Just tell us what you do.' },
  { icon: CalendarDays, title: 'See your posts', text: 'In a minute or two you get a month of topics, with the first 3 posts written and designed for you.' },
  { icon: Bookmark, title: 'Save your plan', text: 'Like it? Make a free account to keep your plan and change any word. No card needed.' },
]

const number = (index: number) => String(index + 1).padStart(2, '0')

export default function HomePage() {
  return (
    <div className={`${marketingFonts} ${s.root} ${s.page}`}>
      <SiteHeader themeToggle={false} />
      <main>
        <section className={s.hero} id="home">
          <div className={`${s.container} ${s.heroGrid}`}>
            <div>
              <span className={s.eyebrow}>Your AI Growth Partner</span>
              <h1>Grow smarter.<br /><em>Grow faster.</em></h1>
              <p className={s.heroCopy}>AI-powered growth for modern businesses. We help local and growing businesses attract more customers, automate everyday work, and build stronger customer relationships.</p>
              <WebsiteStart />
              <a className={`${s.btn} ${s.btnGhost}`} href="#solutions">Explore Solutions <ArrowDown size={18} aria-hidden="true" /></a>
              <div className={s.heroNote}><span className={s.avatars} aria-hidden="true"><i /><i /><i /></span> Practical AI. Clear strategy. Growth that matters.</div>
            </div>
            <ExamplePosts />
          </div>
        </section>

        <div className={s.trustStrip}>
          <div className={`${s.container} ${s.trustInner}`}>
            <strong>One growth partner.</strong><span>Get discovered</span><span>Convert more leads</span><span>Automate operations</span><span>Keep customers coming back</span>
          </div>
        </div>

        <section className={`${s.section} ${s.posts}`} id="posts">
          <div className={s.container}>
            <div className={s.sectionHead} data-reveal="">
              <span className={s.eyebrow}>Try it free</span>
              <h2>Build a month of social posts.</h2>
              <p>Never wonder what to post again. See what we would write for your business before you sign up.</p>
            </div>
            <div className={s.postSteps}>
              {postSteps.map((step, index) => (
                <div key={step.title} className={s.postStep} data-reveal="">
                  <div className={s.serviceIcon}><step.icon size={24} aria-hidden="true" /></div>
                  <h3>{index + 1}. {step.title}</h3>
                  <p>{step.text}</p>
                </div>
              ))}
            </div>
            <Link className={`${s.btn} ${s.btnPrimary}`} href={BUILD_POSTS}>Build my posts <ArrowRight size={18} aria-hidden="true" /></Link>
          </div>
        </section>

        <section className={`${s.section} ${s.services}`} id="solutions">
          <div className={s.container}>
            <div className={s.sectionHead} data-reveal="">
              <span className={s.eyebrow}>What we do</span>
              <h2>Everything you need to move your business forward.</h2>
              <p>We bring practical AI, marketing, and technology together to help you find customers, serve them better, and grow with confidence.</p>
            </div>
            <div className={s.serviceGrid}>
              {services.map((service) => (
                <article key={service.title} className={s.serviceCard} data-reveal="">
                  <div className={s.serviceIcon}><service.icon size={24} aria-hidden="true" /></div>
                  <h3>{service.title}</h3>
                  <p>{service.text}</p>
                  <ul>{service.items.map((item) => <li key={item}>{item}</li>)}</ul>
                  <Link className={s.textLink} href="/contact">{service.cta} <span><ArrowRight size={16} aria-hidden="true" /></span></Link>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className={`${s.section} ${s.challenge}`} id="about">
          <div className={`${s.container} ${s.challengeGrid}`}>
            <div className={s.challengeCopy} data-reveal="">
              <span className={s.eyebrow}>The opportunity</span>
              <h2>Your business deserves smarter ways to grow.</h2>
              <p>Running a business takes focus. Finding customers, responding to inquiries, managing follow-ups, and keeping your digital presence current can pull you away from what you do best.</p>
              <p>GrowZen AI helps bring those moving parts together with practical technology and a clear growth plan.</p>
              <Link className={`${s.btn} ${s.btnPrimary}`} href="/contact">Let&apos;s find your opportunity <ArrowUpRight size={18} aria-hidden="true" /></Link>
            </div>
            <div className={s.challengeList} data-reveal="">
              {challenges.map((text, index) => <div key={text} className={s.challengeItem}><b>{number(index)}</b> {text}</div>)}
            </div>
          </div>
        </section>

        <section className={`${s.section} ${s.approach}`} id="approach">
          <div className={s.container}>
            <div className={s.sectionHead} data-reveal="">
              <span className={s.eyebrow}>A practical path to progress</span>
              <h2>Simple steps. Smarter growth.</h2>
              <p>We start with your business goals, focus on the biggest opportunities, and improve based on what the results tell us.</p>
            </div>
            <div className={s.steps}>
              {steps.map((step, index) => <div key={step.title} className={s.step} data-reveal=""><div className={s.stepNum}>{number(index)}</div><h3>{step.title}</h3><p>{step.text}</p></div>)}
            </div>
          </div>
        </section>

        <section className={`${s.section} ${s.industries}`} id="industries">
          <div className={s.container}>
            <div className={s.sectionHead} data-reveal="">
              <span className={s.eyebrow}>Who we help</span>
              <h2>Built for businesses with room to grow.</h2>
              <p>Our approach adapts to the way your business works, the customers you serve, and the goals you want to reach.</p>
            </div>
            <div className={s.industryGrid}>
              {industries.map((industry) => <div key={industry.title} className={s.industry} data-reveal=""><div className={s.symbol}><industry.icon size={24} aria-hidden="true" /></div><h3>{industry.title}</h3><p>{industry.text}</p></div>)}
            </div>
          </div>
        </section>

        <section className={`${s.section} ${s.why}`}>
          <div className={s.container}>
            <div className={s.sectionHead} data-reveal="">
              <span className={s.eyebrow}>Why GrowZen AI</span>
              <h2>More than marketing. A partner in your growth.</h2>
              <p>We connect the pieces that help a business grow instead of treating every challenge as a separate service.</p>
            </div>
            <div className={s.whyGrid}>
              {reasons.map((reason) => <div key={reason.title} className={s.whyItem} data-reveal=""><h3>{reason.title}</h3><p>{reason.text}</p></div>)}
            </div>
          </div>
        </section>

        <section className={`${s.section} ${s.venture}`}>
          <div className={s.container}>
            <div className={s.ventureCard} data-reveal="">
              <div>
                <span className={s.eyebrow}>Built with an AI-first mindset</span>
                <h2>We believe intelligent technology should be useful to every business.</h2>
                <p>GrowZen AI brings that belief into practical growth solutions, helping businesses access capabilities that once felt out of reach.</p>
              </div>
              <div className={s.ventureLogo} aria-hidden="true">GROW<br />ZEN AI</div>
            </div>
          </div>
        </section>

        <section className={s.cta} id="contact">
          <div className={s.container} data-reveal="">
            <span className={s.eyebrow}>Let&apos;s grow together</span>
            <h2>Ready to make your next stage of growth happen?</h2>
            <p>Start with a free month of post ideas, or tell us what you want to achieve and we&apos;ll talk about the opportunities that matter most.</p>
            <WebsiteStart />
            <Link className={`${s.btn} ${s.btnGhost}`} href="/contact">Start a Conversation <ArrowUpRight size={18} aria-hidden="true" /></Link>
          </div>
        </section>
      </main>
      <SiteFooter />
      <RevealOnScroll />
    </div>
  )
}
