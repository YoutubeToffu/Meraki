import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, ArrowUpRight, Check, FileText, ShieldCheck, Sparkles } from 'lucide-react'
import { SiteFooter, SiteHeader } from '@/components/marketing/site-shell'
import './home.css'

const description = 'AI-powered, human-led marketing for founder-led SaaS teams. Research your buyers, sharpen your positioning, and launch agreed growth activities in a 30-day Growth Sprint.'

export const metadata: Metadata = {
  title: { absolute: 'GrowZen AI | Human-led, AI-powered SaaS Marketing' },
  description,
  alternates: { canonical: '/' },
  openGraph: { title: 'GrowZen AI | Human-led, AI-powered SaaS Marketing', description, url: '/' },
  twitter: { card: 'summary_large_image', title: 'GrowZen AI | Human-led, AI-powered SaaS Marketing', description },
}

const deliverables = [
  { number: '01', title: 'Know who to reach', text: 'A buyer profile and market brief: who you serve, what they need, and where to reach them.', output: 'Buyer profile + competitor findings' },
  { number: '02', title: 'Give buyers a reason to care', text: 'A positioning brief and messaging direction that connect your product to a specific customer problem.', output: 'Positioning brief + message drafts' },
  { number: '03', title: 'Put the plan into motion', text: 'Outreach or content drafts, conversion recommendations, and an initial set of agreed activities launched after approval.', output: 'Campaign assets + experiment roadmap' },
]

const weeks = [
  { week: '01', title: 'Discover', text: 'Review your product, buyers, competitors, and current marketing.', output: 'Market findings & buyer profile' },
  { week: '02', title: 'Position', text: 'Agree on the audience, message, and first channels to test.', output: 'Positioning & channel priorities' },
  { week: '03', title: 'Prepare', text: 'Draft campaign assets and conversion recommendations for your review.', output: 'Assets ready for approval' },
  { week: '04', title: 'Launch & hand over', text: 'Launch approved activities within the agreed scope and set the next priorities.', output: 'Launch summary & next-step roadmap' },
]

const faqs = [
  { q: 'Is this software or a managed service?', a: 'This offer is a managed marketing service, supported by AI workflows. We handle research, strategy, and agreed execution. You provide product context, feedback, and approvals; you are not buying a tool you need to operate yourself.' },
  { q: 'Who is the Sprint a good fit for?', a: 'Founder-led SaaS and AI teams with a working product, early users or a clear target buyer, and time to give feedback. If you are still validating the product itself or need guaranteed revenue, this is not the right engagement.' },
  { q: 'What do you need from our team?', a: 'An introduction to your product, access to a demo or relevant materials, and a point of contact for feedback and approvals. Channel access may be needed for agreed launches. We confirm requirements before starting.' },
  { q: 'Will you actually launch campaigns?', a: 'Yes, we launch an initial set of approved activities within the agreed scope. The channels, assets, and amount of execution are defined before work starts. Recommendations and prepared assets are distinguished from activities actually launched in the handover.' },
  { q: 'What determines the price?', a: 'The displayed ranges are indicative. Research depth, channels, asset volume, and execution requirements determine the quote. We confirm the exact fee, billing currency, scope, and any third-party costs before you commit. The founding price is an introductory offer; its availability is confirmed in your quote.' },
  { q: 'Are advertising and tools included?', a: 'Do not assume advertising spend or third-party subscriptions are included in the displayed service fee. Any required budget or tools, and who pays for them, are itemized in the agreed scope. Paid advertising management is not part of the standard Sprint unless explicitly agreed.' },
  { q: 'What happens after 30 days?', a: 'You keep the research, positioning, prepared assets, and roadmap and can execute the next steps yourself. Ongoing work is available through the Growth Engine, with no obligation to continue. If you already have a strategy, we assess whether you need a Sprint before recommending ongoing work.' },
  { q: 'Who reviews the work, and are results guaranteed?', a: 'AI supports research synthesis, drafting, and analysis. A person reviews the strategy and brand-facing work, and you approve activities before launch. We report what was done and learned, but do not guarantee leads, revenue, or rankings.' },
]

function SprintLink({ className = '' }: { className?: string }) {
  return <Link href="/contact?plan=sprint" className={`gz-button gz-button-primary ${className}`}>Discuss your Growth Sprint <ArrowUpRight aria-hidden="true" size={17} /></Link>
}

export default function HomePage() {
  return (
    <div className="mk gz-home bg-[#070c18] text-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: faqs.map((faq) => ({ '@type': 'Question', name: faq.q, acceptedAnswer: { '@type': 'Answer', text: faq.a } })),
      }) }} />
      <SiteHeader />
      <main>
        <section className="gz-hero">
          <div className="gz-container gz-hero-grid">
            <div>
              <p className="gz-eyebrow"><span className="gz-status-dot" /> For founder-led SaaS &amp; AI teams</p>
              <h1>Your product is ready.<br />Build a clearer path <span>to customers.</span></h1>
              <p className="gz-hero-lead">AI-powered, human-led marketing. Delivered for you.</p>
              <p className="gz-body">In a 30-day Growth Sprint, we research your buyers, sharpen your positioning, and prepare and launch agreed growth activities. You stay in control of your brand.</p>
              <div className="gz-actions">
                <SprintLink />
                <a href="#sample" className="gz-text-link">See a sample deliverable <ArrowRight aria-hidden="true" size={17} /></a>
              </div>
              <div className="gz-hero-notes">
                <span><Check aria-hidden="true" size={15} /> Managed service, not another tool</span>
                <span><ShieldCheck aria-hidden="true" size={15} /> Your approval before launch</span>
              </div>
            </div>
            <div className="gz-preview">
              <div className="gz-preview-top"><span><FileText aria-hidden="true" size={17} /> Positioning brief</span><span className="gz-tag">Illustrative sample</span></div>
              <p className="gz-preview-label">Example product: a customer onboarding tool</p>
              <h2>From a broad pitch<br />to a buyer-specific message.</h2>
              <div className="gz-before"><p className="gz-preview-label">Before</p><p>&ldquo;An all-in-one platform for better onboarding.&rdquo;</p></div>
              <div className="gz-after"><p className="gz-preview-label">Positioning direction</p><p>&ldquo;Help lean SaaS teams guide new users from signup to their first useful action.&rdquo;</p></div>
              <div className="gz-preview-footer"><span>Next: test the message in an approved campaign</span><ArrowRight aria-hidden="true" size={18} /></div>
              <p className="gz-disclosure">Fictional example, not a customer project or measured result.</p>
            </div>
          </div>
        </section>

        <div className="gz-facts">
          <dl className="gz-container">
            <div><dt>The engagement</dt><dd>30-day managed Sprint</dd></div>
            <div><dt>Your involvement</dt><dd>Context, feedback &amp; approval</dd></div>
            <div><dt>The handover</dt><dd>Research, assets &amp; next steps</dd></div>
          </dl>
        </div>

        <section id="sample" className="gz-section gz-container">
          <div className="gz-sample-grid">
            <div>
              <p className="gz-eyebrow">See the work, not just the promise</p>
              <h2 className="gz-heading">A useful plan starts<br />with specific decisions.</h2>
              <p className="gz-body">Here is how a positioning brief connects a buyer problem to a testable campaign. Your actual brief is based on your product and research, not this example.</p>
              <p className="gz-sample-caption"><FileText aria-hidden="true" size={17} /> Annotated example &middot; fictional SaaS product</p>
            </div>
            <div className="gz-brief">
              <div className="gz-brief-heading"><h3>Inside the brief</h3><span className="gz-tag">Sample</span></div>
              <dl>
                <div><dt>Target buyer</dt><dd>Founder-led SaaS teams without a dedicated onboarding team.</dd></div>
                <div><dt>Problem to validate</dt><dd>New users sign up but struggle to reach their first useful action.</dd></div>
                <div><dt>Campaign hypothesis</dt><dd>A practical onboarding checklist may start relevant conversations with these teams.</dd></div>
                <div><dt>What to measure</dt><dd>Relevant replies and qualified conversations, with a baseline agreed before launch.</dd></div>
              </dl>
              <p className="gz-brief-note"><ShieldCheck aria-hidden="true" size={16} /> Hypothesis first. Customer approval next. Evidence after launch.</p>
            </div>
          </div>
        </section>

        <section id="solutions" className="gz-section gz-tinted">
          <div className="gz-container">
            <div className="gz-section-intro"><p className="gz-eyebrow">What you receive</p><h2 className="gz-heading">Less scattered marketing.<br />More work you can use.</h2><p className="gz-body">A connected set of deliverables, not six separate tools to figure out.</p></div>
            <div className="gz-deliverables">
              {deliverables.map((item) => <article key={item.number}><span className="gz-number">{item.number}</span><h3>{item.title}</h3><p className="gz-body">{item.text}</p><p className="gz-output"><FileText aria-hidden="true" size={16} />{item.output}</p></article>)}
            </div>
          </div>
        </section>

        <section id="sprint" className="gz-section gz-container">
          <div className="gz-section-intro"><p className="gz-eyebrow">The 30-Day Growth Sprint</p><h2 className="gz-heading">A defined start.<br />A practical next step.</h2><p className="gz-body">We agree on scope before starting, prepare work for review, and distinguish what we recommend from what we actually launch.</p></div>
          <ol id="process" className="gz-timeline">
            {weeks.map((week) => <li key={week.week}><span className="gz-week">Week {week.week}</span><h3>{week.title}</h3><p className="gz-body">{week.text}</p><p className="gz-timeline-output">{week.output}</p></li>)}
          </ol>
          <div className="gz-sprint-bottom"><p>Built for teams with a working product and a point of contact for approvals.</p><SprintLink /></div>
        </section>

        <section id="pricing" className="gz-section gz-tinted">
          <div className="gz-container">
            <div className="gz-section-intro"><p className="gz-eyebrow">Two ways to work together</p><h2 className="gz-heading">Start focused.<br />Continue if it makes sense.</h2><p className="gz-body">Indicative service fees. Your quote confirms the exact scope, price, and billing currency.</p></div>
            <div className="gz-pricing-grid">
              <article className="gz-price-card">
                <p className="gz-eyebrow">Build the foundation</p><h3>30-Day Growth Sprint</h3>
                <p className="gz-price">$1,000&ndash;$1,500</p><p className="gz-price-note">One-time introductory range &middot; availability confirmed in your quote</p>
                <p className="gz-body">For founders who need a clearer audience, message, and first set of growth activities.</p>
                <ul>{['Market brief and buyer profile', 'Positioning and messaging direction', 'Agreed campaign assets and initial launch', 'Conversion recommendations and next-step roadmap'].map((item) => <li key={item}><Check aria-hidden="true" size={17} />{item}</li>)}</ul>
                <SprintLink />
              </article>
              <article className="gz-price-card gz-price-featured">
                <p className="gz-eyebrow">Keep executing</p><h3>Growth Engine</h3>
                <p className="gz-price">$1,000&ndash;$2,500 <span>/ month</span></p><p className="gz-price-note">Scope-based monthly partnership</p>
                <p className="gz-body">For teams ready for ongoing research, distribution, and measured growth experiments.</p>
                <ul>{['Prospect research and agreed outreach', 'Content creation and distribution', 'Growth experiments and conversion improvements', 'Monthly performance insights and next priorities'].map((item) => <li key={item}><Check aria-hidden="true" size={17} />{item}</li>)}</ul>
                <Link href="/contact?plan=engine" className="gz-button gz-button-secondary">Discuss ongoing growth <ArrowUpRight aria-hidden="true" size={17} /></Link>
              </article>
            </div>
            <div className="gz-scope-note"><ShieldCheck aria-hidden="true" size={20} /><p><strong>No assumed extras.</strong> Channels, asset volume, access requirements, and execution are agreed in your quote. Advertising spend, third-party subscriptions, paid ad management, and a full website rebuild are not assumed to be included. Any additional work or costs must be agreed separately.</p></div>
          </div>
        </section>

        <section id="approach" className="gz-section gz-container">
          <div className="gz-approach-grid">
            <div><p className="gz-eyebrow">Clear ownership, not autopilot</p><h2 className="gz-heading">AI accelerates the work.<br />People own the decisions.</h2><p className="gz-body">You are hiring a managed service, not handing your brand to an unattended system.</p></div>
            <dl className="gz-ownership">
              <div><dt><Sparkles aria-hidden="true" size={20} /> AI supports</dt><dd>Research synthesis, first drafts, and analysis.</dd></div>
              <div><dt><FileText aria-hidden="true" size={20} /> People review</dt><dd>Strategy, relevance, and brand-facing work before it reaches you.</dd></div>
              <div><dt><ShieldCheck aria-hidden="true" size={20} /> You decide</dt><dd>Provide context, request changes, and approve activities before launch.</dd></div>
            </dl>
          </div>
          <div className="gz-fit"><p><strong>A strong fit:</strong> a working SaaS or AI product, a defined buyer or early users, and a founder ready to collaborate.</p><p><strong>Not the right fit:</strong> product validation from scratch, guaranteed leads or revenue, or a fully hands-off engagement.</p></div>
        </section>

        <section id="faq" className="gz-section gz-tinted">
          <div className="gz-container gz-faq"><div className="gz-section-intro"><p className="gz-eyebrow">Before you commit</p><h2 className="gz-heading">The practical questions.</h2></div>
            {faqs.map((faq) => <details key={faq.q}><summary>{faq.q}<span aria-hidden="true">+</span></summary><p className="gz-body">{faq.a}</p></details>)}
          </div>
        </section>

        <section id="contact" className="gz-section gz-container">
          <div className="gz-final"><p className="gz-eyebrow">Your next step</p><h2 className="gz-heading">Let's work out what<br />your next stage needs.</h2><p className="gz-body">Tell us about your product and current marketing. We will assess fit and recommend a scope before you commit.</p><SprintLink /><p className="gz-final-note">A focused engagement. Clear approvals. No guaranteed revenue claims.</p></div>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
