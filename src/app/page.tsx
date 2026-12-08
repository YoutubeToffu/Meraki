import Link from 'next/link'
import {
  ArrowRight, ArrowUpRight, BarChart3, Check, Compass, Crosshair, Megaphone,
  MousePointerClick, PenLine, Search, Sparkles, TrendingUp,
} from 'lucide-react'
import { SiteFooter, SiteHeader } from '@/components/marketing/site-shell'

const engine = [
  { icon: Search, title: 'AI Market Intelligence', text: 'Understand your market, identify your ideal customers, and uncover where the opportunities are.' },
  { icon: Crosshair, title: 'AI Positioning Engine', text: 'Craft clear messaging that explains what you do, who it is for, and why it matters.' },
  { icon: Megaphone, title: 'AI Customer Acquisition', text: 'Find and reach the right prospects with researched, relevant outreach.' },
  { icon: PenLine, title: 'AI Content & Distribution', text: 'Turn your ideas and expertise into useful content across the channels where your buyers pay attention.' },
  { icon: MousePointerClick, title: 'AI Conversion Engine', text: 'Improve landing pages and funnels so more interested visitors become customers.' },
  { icon: BarChart3, title: 'AI Growth Intelligence', text: 'Track experiments and performance to learn what to improve, repeat, and scale.' },
]

const sprintIncludes = [
  'Market and competitor analysis',
  'Ideal customer profile and positioning',
  'Targeted outreach and content plan',
  'Conversion recommendations',
  'Prioritized growth experiments',
]

const outcomes = [
  'A clear growth strategy',
  'A defined target audience',
  'Launch-ready growth campaigns',
  'A prioritized growth roadmap',
]

const weeks = [
  { week: 'Week 1', title: 'Discover', text: 'We learn your product, buyers, and competitors, and audit how you currently reach customers.' },
  { week: 'Week 2', title: 'Position', text: 'We define your ideal customer and sharpen the message that explains why you are the right choice.' },
  { week: 'Week 3', title: 'Build', text: 'We prepare outreach, content, and conversion improvements for you to review and approve.' },
  { week: 'Week 4', title: 'Launch & plan', text: 'We launch the first activities and hand over a prioritized roadmap for what to do next.' },
]

const principles = [
  { title: 'AI does the heavy lifting', text: 'Research, drafting, and analysis run on AI workflows, so work moves faster and costs less than a traditional agency.' },
  { title: 'Humans own the strategy', text: 'Every strategy and message is reviewed by a person who understands your market, not published on autopilot.' },
  { title: 'You approve everything', text: 'Nothing goes out under your brand without your sign-off.' },
  { title: 'Measured, not promised', text: 'We track what we launch and report what we learn, including what did not work.' },
]

const fit = {
  good: [
    'You have a working SaaS or AI product and early users or a clear target buyer',
    'You are founder-led and do not have a full marketing team yet',
    'You want a repeatable acquisition process, not one-off tactics',
  ],
  notYet: [
    'You are still validating whether the product should exist',
    'You are looking for guaranteed leads, revenue, or rankings',
    'You want to hand off decisions with no involvement',
  ],
}

const faqs = [
  { q: 'What do you need from us?', a: 'An intro call, access to your product or demo, and a point of contact for quick feedback and approvals. We handle the research and the heavy lifting from there.' },
  { q: 'What happens after the Sprint?', a: 'You keep the strategy, messaging, and roadmap and can run them yourself. If you want ongoing execution, the Growth Engine continues the work month to month. There is no obligation.' },
  { q: 'Who is GrowZen AI built for?', a: 'AI-native startups and SaaS businesses that have a product and need a repeatable way to reach their ideal customers and grow adoption.' },
  { q: 'Do you guarantee customers or revenue?', a: 'No. We build and run growth experiments, improve distribution, and measure performance. Results depend on your product, market, offer, timing, and many other factors.' },
  { q: 'What happens in the first 30 days?', a: 'We learn your product and market, define your ideal customer, sharpen your positioning, prioritize channels, and launch an initial set of growth activities.' },
  { q: 'Do we need a marketing team?', a: 'No. GrowZen AI supports founder-led teams with research, strategy, execution, and AI-enabled workflows. You stay in control of your brand and approvals.' },
  { q: 'How is pricing determined?', a: 'The Growth Sprint and Growth Engine are priced as ranges. After a conversation about your product, goals, and the scope of work, we recommend the right option and confirm pricing.' },
]

const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
}

export default function HomePage() {
  return (
    <div className="mk bg-[#070c18] text-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      <SiteHeader />
      <main>
        <section className="relative overflow-hidden">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_75%_25%,rgba(90,70,220,0.24),transparent_42%),radial-gradient(ellipse_at_15%_90%,rgba(33,74,134,0.12),transparent_40%)]" />
          <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 pb-20 pt-20 sm:px-8 sm:pb-28 sm:pt-28 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12 lg:pb-36 lg:pt-32">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-400/20 bg-blue-400/[0.07] px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-blue-300"><span className="h-1.5 w-1.5 rounded-full bg-blue-400" /> AI growth partner for SaaS startups</div>
              <h1 className="mt-7 max-w-3xl text-[2.9rem] font-semibold leading-[1.04] tracking-[-0.045em] sm:text-6xl lg:text-[4.5rem]">
                You build the product.<br />We build your <span className="bg-gradient-to-r from-blue-300 via-blue-400 to-indigo-400 bg-clip-text text-transparent">growth engine.</span>
              </h1>
              <p className="mt-7 max-w-xl text-base leading-8 text-slate-400 sm:text-lg">
                GrowZen AI helps AI-native startups turn great products into paying customers, with a growth system that researches, strategizes, and executes.
              </p>
              <div className="mt-9 flex flex-wrap items-center gap-3">
                <Link href="/contact?plan=sprint" className="inline-flex items-center justify-center gap-2 rounded-full bg-blue-500 px-6 py-4 text-sm font-semibold text-white shadow-[0_8px_35px_rgba(59,130,246,0.25)] transition hover:bg-blue-400">Start Your 30-Day Growth Sprint <ArrowUpRight className="h-4 w-4" /></Link>
                <Link href="/contact" className="inline-flex items-center gap-2 rounded-full border border-white/15 px-6 py-4 text-sm font-semibold text-white transition hover:border-white/40 hover:bg-white/5">Book a Conversation <ArrowRight className="h-4 w-4" /></Link>
              </div>
              <p className="mt-6 text-xs text-slate-400">Founder-friendly. Strategy first. No guaranteed outcomes, just a focused, measurable approach.</p>
            </div>
            <div aria-hidden="true" className="relative mx-auto w-full max-w-[500px]">
              <div className="absolute inset-8 rounded-full bg-indigo-600/20 blur-[80px]" />
              <div className="relative overflow-hidden rounded-[28px] border border-white/10 bg-gradient-to-br from-[#16233d] to-[#0b1325] p-5 shadow-2xl sm:p-7">
                <div className="flex items-center justify-between border-b border-white/10 pb-5">
                  <div className="flex items-center gap-2.5"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/15 text-blue-300"><TrendingUp className="h-4 w-4" /></span><div><p className="text-sm font-semibold">The growth engine</p><p className="mt-0.5 text-xs text-slate-500">From strategy to scale</p></div></div>
                  <span className="rounded-full border border-blue-400/20 px-2.5 py-1 text-[10px] uppercase tracking-wider text-blue-300">One system</span>
                </div>
                <div className="grid gap-2.5 py-6">
                  {['Understand your market', 'Sharpen your positioning', 'Reach the right prospects', 'Convert more interest', 'Learn what to scale'].map((step, index) => (
                    <div key={step} className="flex items-center gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.035] px-4 py-3.5"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1d3155] text-xs font-semibold text-blue-300">{index + 1}</span><span className="text-sm font-medium text-slate-200">{step}</span></div>
                  ))}
                </div>
                <div className="flex items-center justify-between rounded-xl bg-blue-500/10 px-4 py-3 text-xs text-blue-200"><span>Growth, powered by AI</span><Sparkles className="h-4 w-4" /></div>
              </div>
            </div>
          </div>
        </section>

        <section id="solutions" className="scroll-mt-8 border-t border-white/[0.07] mx-auto max-w-7xl px-5 py-24 sm:px-8 sm:py-32">
          <div className="mx-auto max-w-2xl text-center"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-400">The SaaS growth engine</p><h2 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">From strategy to scale, in one connected system.</h2><p className="mt-5 text-base leading-8 text-slate-400">Most startups piece growth together from disconnected tactics. We connect the work so each stage informs the next.</p></div>
          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {engine.map((item, index) => (
              <article key={item.title} className="rounded-3xl border border-white/10 bg-gradient-to-br from-white/[0.055] to-white/[0.015] p-7 transition duration-300 hover:-translate-y-1 hover:border-blue-400/30">
                <div className="flex items-center justify-between"><div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-300"><item.icon className="h-5 w-5" /></div><span className="text-sm text-slate-600">0{index + 1}</span></div>
                <h3 className="mt-6 text-lg font-semibold tracking-tight">{item.title}</h3>
                <p className="mt-3 text-sm leading-7 text-slate-400">{item.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="sprint" className="scroll-mt-8 border-y border-white/[0.07] bg-[#0c1424]">
          <div className="mx-auto max-w-7xl px-5 py-24 sm:px-8 sm:py-32">
            <div className="grid gap-10 rounded-[2rem] border border-blue-400/20 bg-gradient-to-br from-[#1a2147] via-[#111a35] to-[#0e1730] p-7 sm:p-12 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
              <div>
                <span className="inline-block rounded-full bg-gradient-to-r from-blue-500 to-indigo-500 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider">Our flagship offer</span>
                <h2 className="mt-6 text-4xl font-semibold tracking-tight sm:text-5xl">30-Day Growth Sprint</h2>
                <p className="mt-4 max-w-lg text-base leading-8 text-slate-300">A focused growth foundation for SaaS founders ready to find their next customers: clear strategy, sharper positioning, and campaigns ready to launch.</p>
                <ul className="mt-8 grid gap-3.5">{sprintIncludes.map((item) => <li key={item} className="flex gap-3 text-sm text-slate-200"><Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />{item}</li>)}</ul>
                <Link href="/contact?plan=sprint" className="mt-9 inline-flex items-center gap-2 rounded-full bg-white px-6 py-4 text-sm font-semibold text-slate-950 transition hover:bg-blue-100">Start Your Growth Sprint <ArrowUpRight className="h-4 w-4" /></Link>
              </div>
              <div className="border-t border-white/10 pt-8 lg:border-l lg:border-t-0 lg:pl-12 lg:pt-0">
                <h3 className="text-lg font-semibold">What you&apos;ll walk away with</h3>
                <div className="mt-6 grid gap-4">{outcomes.map((item) => <div key={item} className="flex items-center gap-3 text-sm font-medium text-slate-200"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-300"><Compass className="h-4 w-4" /></span>{item}</div>)}</div>
                <div className="mt-8 rounded-2xl bg-white/[0.06] p-5"><p className="text-xs uppercase tracking-wider text-slate-400">Founding price</p><p className="mt-1 text-2xl font-semibold">$1,000–$1,500</p></div>
              </div>
            </div>
          </div>
        </section>

        <section id="process" className="scroll-mt-8 mx-auto max-w-7xl px-5 py-24 sm:px-8 sm:py-32">
          <div className="mx-auto max-w-2xl text-center"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-400">How the Sprint works</p><h2 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">Four weeks, one clear plan.</h2><p className="mt-5 text-base leading-8 text-slate-400">A defined process so you always know what is happening and what comes next.</p></div>
          <ol className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {weeks.map((item) => (
              <li key={item.week} className="rounded-3xl border border-white/10 bg-white/[0.03] p-7">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-400">{item.week}</p>
                <h3 className="mt-4 text-xl font-semibold tracking-tight">{item.title}</h3>
                <p className="mt-3 text-sm leading-7 text-slate-400">{item.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="approach" className="scroll-mt-8 border-y border-white/[0.07] bg-[#0c1424]">
          <div className="mx-auto max-w-7xl px-5 py-24 sm:px-8 sm:py-32">
            <div className="mx-auto max-w-2xl text-center"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-400">Our approach</p><h2 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">AI speed, human judgment.</h2><p className="mt-5 text-base leading-8 text-slate-400">AI makes growth work faster. People make sure it is the right work.</p></div>
            <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {principles.map((item) => (
                <div key={item.title} className="rounded-3xl border border-white/10 bg-gradient-to-br from-white/[0.05] to-transparent p-7">
                  <h3 className="text-base font-semibold">{item.title}</h3>
                  <p className="mt-3 text-sm leading-7 text-slate-400">{item.text}</p>
                </div>
              ))}
            </div>
            <div className="mt-16 grid gap-5 lg:grid-cols-2">
              <div className="rounded-3xl border border-blue-400/20 bg-blue-500/[0.04] p-8">
                <h3 className="text-lg font-semibold">A strong fit if</h3>
                <ul className="mt-5 grid gap-3.5">{fit.good.map((item) => <li key={item} className="flex gap-3 text-sm leading-6 text-slate-300"><Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />{item}</li>)}</ul>
              </div>
              <div className="rounded-3xl border border-white/10 bg-white/[0.02] p-8">
                <h3 className="text-lg font-semibold">Probably not the right time if</h3>
                <ul className="mt-5 grid gap-3.5">{fit.notYet.map((item) => <li key={item} className="flex gap-3 text-sm leading-6 text-slate-400"><span aria-hidden="true" className="mt-0.5 w-4 shrink-0 text-center text-slate-500">&ndash;</span>{item}</li>)}</ul>
              </div>
            </div>
          </div>
        </section>

        <section id="pricing" className="scroll-mt-8 mx-auto max-w-7xl px-5 py-24 sm:px-8 sm:py-32">
          <div className="mx-auto max-w-2xl text-center"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-400">Pricing</p><h2 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">Keep growing, month after month.</h2><p className="mt-5 text-base leading-8 text-slate-400">Start with a sprint. Keep the momentum with a managed growth engine.</p></div>
          <div className="mt-14 grid gap-5 lg:grid-cols-2">
            <div className="flex flex-col rounded-3xl border border-white/10 bg-[#101b2e] p-8">
              <h3 className="text-xl font-semibold">30-Day Growth Sprint</h3>
              <p className="mt-5 text-4xl font-semibold tracking-tight">$1,000–$1,500</p><p className="mt-1 text-sm text-slate-500">One-time founding price</p>
              <p className="mt-5 text-sm leading-7 text-slate-400">A focused engagement to understand your product, sharpen your message, and launch your growth foundation.</p>
              <ul className="my-7 grid gap-3.5">{['Market & competitor research', 'Ideal customer & positioning', 'Acquisition strategy', 'Growth roadmap'].map((item) => <li key={item} className="flex gap-3 text-sm text-slate-300"><Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />{item}</li>)}</ul>
              <Link href="/contact?plan=sprint" className="mt-auto inline-flex items-center justify-center gap-2 rounded-full border border-white/20 px-6 py-3.5 text-sm font-semibold transition hover:bg-white/5">Explore the Sprint <ArrowRight className="h-4 w-4" /></Link>
            </div>
            <div className="mk-panel flex flex-col rounded-3xl border border-blue-400/40 bg-gradient-to-br from-[#182555] to-[#101b2e] p-8 shadow-[0_0_60px_rgba(80,90,230,0.12)]">
              <div className="flex items-center justify-between"><h3 className="text-xl font-semibold">GrowZen AI Growth Engine</h3><span className="rounded-full bg-blue-500/20 px-3 py-1 text-[11px] font-semibold text-blue-200">Ongoing</span></div>
              <p className="mt-5 text-4xl font-semibold tracking-tight">$1,000–$2,500 <span className="text-base font-medium text-slate-400">/ month</span></p><p className="mt-1 text-sm text-slate-500">Scope-based monthly partnership</p>
              <p className="mt-5 text-sm leading-7 text-slate-300">Your ongoing AI growth partner, helping your startup build distribution and improve acquisition over time.</p>
              <ul className="my-7 grid gap-3.5">{['Ongoing prospect research & outreach', 'Content creation & distribution', 'Growth experiments & optimization', 'Monthly performance insights'].map((item) => <li key={item} className="flex gap-3 text-sm text-slate-200"><Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />{item}</li>)}</ul>
              <Link href="/contact?plan=engine" className="mt-auto inline-flex items-center justify-center gap-2 rounded-full bg-blue-500 px-6 py-3.5 text-sm font-semibold transition hover:bg-blue-400">Talk About the Growth Engine <ArrowUpRight className="h-4 w-4" /></Link>
            </div>
          </div>
          <p className="mx-auto mt-8 max-w-2xl text-center text-sm leading-7 text-slate-400">Pricing depends on scope. Results are not guaranteed and depend on your product, market, offer, and timing.</p>
        </section>

        <section id="faq" className="scroll-mt-8 border-t border-white/[0.07] bg-[#0c1424]">
          <div className="mx-auto max-w-3xl px-5 py-24 sm:px-8 sm:py-32">
            <div className="text-center"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-400">FAQ</p><h2 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">Questions founders ask.</h2><p className="mt-5 text-base leading-8 text-slate-400">A practical, founder-friendly approach to early growth.</p></div>
            <div className="mt-12 border-t border-white/10">
              {faqs.map((faq) => (
                <details key={faq.q} className="group border-b border-white/10 py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-semibold [&::-webkit-details-marker]:hidden">{faq.q}<span aria-hidden="true" className="text-xl text-blue-400 transition group-open:rotate-45">+</span></summary>
                  <p className="mt-3 text-sm leading-7 text-slate-400">{faq.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section id="contact" className="mx-auto max-w-7xl px-5 py-24 sm:px-8 sm:py-32">
          <div className="mk-panel relative overflow-hidden rounded-[2rem] border border-blue-400/20 bg-gradient-to-br from-[#26206b] via-[#171d4a] to-[#12183a] px-7 py-16 text-center sm:px-14 sm:py-20">
            <div aria-hidden="true" className="absolute -right-20 -top-32 h-72 w-72 rounded-full bg-indigo-500/25 blur-[70px]" />
            <div className="relative"><h2 className="mx-auto max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">Ready to turn your product into a growing business?</h2><p className="mx-auto mt-5 max-w-xl text-base leading-8 text-slate-300">Let&apos;s find your next customers and build a repeatable growth engine.</p><Link href="/contact" className="mt-8 inline-flex items-center gap-2 rounded-full bg-white px-6 py-4 text-sm font-semibold text-slate-950 transition hover:bg-blue-100">Book a Growth Conversation <ArrowUpRight className="h-4 w-4" /></Link></div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
