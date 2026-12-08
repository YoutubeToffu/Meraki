import type { Metadata } from 'next'
import Link from 'next/link'
import {
  ArrowRight, ArrowUpRight, BarChart3, CalendarDays, Check, Hash, Image as ImageIcon,
  Layers, MessageSquare, ShieldCheck, Sparkles,
} from 'lucide-react'
import { SiteFooter, SiteHeader } from '@/components/marketing/site-shell'

export const metadata: Metadata = {
  title: 'GrowZen Social | AI Social Media Management',
  description: 'Never run out of things to post. GrowZen Social plans, writes, and schedules your social media content. You review and approve every post.',
  alternates: { canonical: '/social' },
  openGraph: {
    title: 'GrowZen Social | AI Social Media Management',
    description: 'We plan, write, and schedule your social posts. You approve every one.',
    url: '/social',
  },
}

// Set to a YouTube/Vimeo embed URL (e.g. https://www.youtube.com/embed/ID) or an mp4 path (e.g. /videos/social.mp4).
// While empty, the hero shows the sample content card instead.
const VIDEO_URL = ''
const VIDEO_POSTER = ''

const platforms = ['LinkedIn', 'Facebook', 'Instagram', 'X', 'Threads']

const problems = [
  { before: 'Posting only when you remember', after: 'A planned schedule, every week' },
  { before: 'Staring at a blank page', after: 'Ready-to-approve drafts in your brand voice' },
  { before: 'Rewriting the same post for each platform', after: 'One idea, adapted for every channel' },
  { before: 'Hours lost on social every week', after: 'A few minutes to review and approve' },
]

const quickFacts = [
  { label: 'What it is', value: 'A done-for-you social media service' },
  { label: 'What you do', value: 'Review and approve posts' },
  { label: 'What we do', value: 'Plan, write, and schedule' },
  { label: 'Where it posts', value: 'LinkedIn, Facebook, Instagram, X, Threads' },
]

const steps = [
  { icon: MessageSquare, title: 'Tell us about your business', text: 'Share your website, services, audience, tone of voice, and the channels you want to grow.' },
  { icon: Sparkles, title: 'We plan and write your content', text: 'AI drafts posts and adapts each one to the platform. A person reviews them before they reach you.' },
  { icon: ShieldCheck, title: 'You approve, we schedule', text: 'Nothing is published without your approval. Approved posts go out at the time you choose.' },
]

const included = [
  { icon: CalendarDays, title: 'A content calendar', text: 'A planned schedule of posts so you are never staring at a blank page.' },
  { icon: Layers, title: 'Posts for each platform', text: 'One idea, written for each channel, within its length and format rules.' },
  { icon: Hash, title: 'Captions and hashtags', text: 'Ready-to-publish copy in your brand voice, with relevant hashtags.' },
  { icon: ImageIcon, title: 'Images and media', text: 'Attach your own photos and graphics. Instagram posts need an image.' },
  { icon: ShieldCheck, title: 'Approval workflow', text: 'Review, request changes, or reject any post. Every post has a clear status.' },
  { icon: BarChart3, title: 'Monthly review', text: 'A summary of what was published and what to improve next month.' },
]

const plans = [
  {
    name: 'Starter',
    who: 'One brand, getting consistent',
    items: ['1 to 2 social channels', 'A regular weekly posting plan', 'Captions, hashtags, and scheduling', 'Approval before every post'],
  },
  {
    name: 'Growth',
    who: 'A brand that wants more reach',
    highlight: true,
    items: ['Up to 3 to 4 social channels', 'A higher posting frequency', 'Platform-specific versions of each post', 'Monthly performance review'],
  },
  {
    name: 'Multi-brand',
    who: 'Agencies and multi-location teams',
    items: ['Each brand managed separately', 'Custom channels and volume', 'Approval workflow for your team', 'Scope tailored to your clients'],
  },
]

const audiences = [
  'Local and small businesses that want to stay visible',
  'Startups and founders building an audience on LinkedIn and X',
  'Agencies managing social for several clients',
]

const faqs = [
  { q: 'Do you post without my approval?', a: 'No. Every post is reviewed and approved by you before it is scheduled or published.' },
  { q: 'Which platforms do you support?', a: 'LinkedIn, Facebook, Instagram, X, and Threads. Availability depends on your account type and the permissions you grant, and we confirm this during setup.' },
  { q: 'Do you write the content or does AI?', a: 'AI produces the first draft quickly. The result is then reviewed so it reflects your business, services, and tone of voice.' },
  { q: 'Can I use my own photos and videos?', a: 'Yes. You can attach your own images. Instagram requires an image for every post.' },
  { q: 'How much does it cost?', a: 'It depends on the number of channels and how often you post. Tell us what you need and we confirm the scope and price before any work begins.' },
  { q: 'Will this get me followers or leads?', a: 'Consistent, useful posting helps people find and remember you. We do not guarantee followers, leads, or sales, because results depend on your market, offer, and audience.' },
  { q: 'Can you also help with wider marketing?', a: 'Yes. For startups that need more than social, our Growth Sprint and Growth Engine cover positioning, outreach, content, and conversion.' },
]

const cta = 'inline-flex items-center justify-center gap-2 rounded-full bg-blue-500 px-6 py-4 text-sm font-semibold text-white shadow-[0_8px_35px_rgba(59,130,246,0.25)] transition hover:bg-blue-400'
const ctaOutline = 'inline-flex items-center justify-center gap-2 rounded-full border border-white/15 px-6 py-4 text-sm font-semibold text-white transition hover:border-white/40 hover:bg-white/5'

function VideoPlayer() {
  const isEmbed = /youtube\.com|youtu\.be|vimeo\.com/.test(VIDEO_URL)
  return (
    <div className="relative mx-auto w-full max-w-[560px]">
      <div className="absolute inset-8 rounded-full bg-indigo-600/20 blur-[80px]" aria-hidden="true" />
      <div className="relative aspect-video overflow-hidden rounded-[24px] border border-white/10 bg-black shadow-2xl">
        {isEmbed ? (
          <iframe src={VIDEO_URL} title="GrowZen Social in 60 seconds" className="h-full w-full" allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowFullScreen loading="lazy" />
        ) : (
          <video src={VIDEO_URL} poster={VIDEO_POSTER || undefined} controls playsInline preload="metadata" className="h-full w-full object-cover" />
        )}
      </div>
      <p className="mt-3 text-center text-xs text-slate-400">Watch how GrowZen Social works</p>
    </div>
  )
}

function SectionHead({ eyebrow, title, text }: { eyebrow: string; title: string; text?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-400">{eyebrow}</p>
      <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-5xl">{title}</h2>
      {text && <p className="mt-5 text-base leading-8 text-slate-400">{text}</p>}
    </div>
  )
}

export default function SocialPage() {
  return (
    <div className="mk bg-[#070c18] text-white">
      <SiteHeader />
      <main>
        <section className="relative overflow-hidden">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_75%_25%,rgba(90,70,220,0.24),transparent_42%),radial-gradient(ellipse_at_15%_90%,rgba(33,74,134,0.12),transparent_40%)]" />
          <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 pb-20 pt-16 sm:px-8 sm:pb-28 sm:pt-24 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-400/20 bg-blue-400/[0.07] px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-blue-300"><span className="h-1.5 w-1.5 rounded-full bg-blue-400" /> GrowZen Social</div>
              <h1 className="mt-7 max-w-3xl text-[2.7rem] font-semibold leading-[1.05] tracking-[-0.04em] sm:text-6xl">
                Your social media, <span className="bg-gradient-to-r from-blue-300 via-blue-400 to-indigo-400 bg-clip-text text-transparent">planned, written and scheduled.</span>
              </h1>
              <p className="mt-6 max-w-xl text-base leading-8 text-slate-400 sm:text-lg">
GrowZen Social is a done-for-you service. We create a steady stream of posts for LinkedIn, Facebook, Instagram, X, and Threads. You review and approve every one before it goes out.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link href="/contact?plan=social" className={cta}>Get a Social Plan <ArrowUpRight className="h-4 w-4" /></Link>
                <a href="#how-it-works" className={ctaOutline}>See How It Works <ArrowRight className="h-4 w-4" /></a>
              </div>
              <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-300">
                {['You approve every post', 'Clear scope before you commit', 'Price confirmed before work starts'].map((t) => <li key={t} className="flex items-center gap-2"><Check className="h-4 w-4 text-blue-400" />{t}</li>)}
              </ul>
              <div className="mt-8 flex flex-wrap items-center gap-2">
                <span className="mr-1 text-xs uppercase tracking-wider text-slate-500">Posts to</span>
                {platforms.map((p) => <span key={p} className="rounded-full border border-white/10 px-3 py-1 text-xs font-medium text-slate-300">{p}</span>)}
              </div>
            </div>

            {VIDEO_URL ? <VideoPlayer /> : <div aria-hidden="true" className="relative mx-auto w-full max-w-[460px]">
              <div className="absolute inset-8 rounded-full bg-indigo-600/20 blur-[80px]" />
              <div className="relative rounded-[28px] border border-white/10 bg-gradient-to-br from-[#16233d] to-[#0b1325] p-5 shadow-2xl sm:p-6">
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <p className="text-sm font-semibold">This week&apos;s content</p>
                  <span className="rounded-full border border-blue-400/20 px-2.5 py-1 text-[10px] uppercase tracking-wider text-blue-300">Sample</span>
                </div>
                <div className="grid gap-3 py-5">
                  {[
                    { day: 'Mon', platform: 'LinkedIn', text: 'Three questions to ask before hiring a vendor', status: 'Approved' },
                    { day: 'Wed', platform: 'Instagram', text: 'Behind the scenes: how we prepare for a launch', status: 'Awaiting review' },
                    { day: 'Fri', platform: 'X', text: 'A quick tip you can use today', status: 'Scheduled' },
                  ].map((post) => (
                    <div key={post.day} className="rounded-2xl border border-white/[0.07] bg-white/[0.035] p-4">
                      <div className="flex items-center justify-between text-xs"><span className="font-semibold text-blue-300">{post.day} · {post.platform}</span><span className="text-slate-500">{post.status}</span></div>
                      <p className="mt-2 text-sm text-slate-200">{post.text}</p>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between rounded-xl bg-blue-500/10 px-4 py-3 text-xs text-blue-200"><span>You approve before anything is published</span><ShieldCheck className="h-4 w-4" /></div>
              </div>
              <p className="mt-3 text-center text-[11px] text-slate-500">Illustration of the workflow, not a customer result.</p>
                          </div>}
                        </div>
                      </section>

                      <section className="border-y border-white/[0.07] bg-[#0c1424]">
                        <dl className="mx-auto grid max-w-7xl gap-px px-5 py-8 sm:grid-cols-2 sm:px-8 lg:grid-cols-4">
                          {quickFacts.map((f) => (
                            <div key={f.label} className="px-2 py-3 lg:px-6">
                              <dt className="text-[11px] font-semibold uppercase tracking-[0.18em] text-blue-400">{f.label}</dt>
                              <dd className="mt-2 text-sm font-medium leading-6 text-slate-200">{f.value}</dd>
                            </div>
                          ))}
                        </dl>
                      </section>

                      <section className="mx-auto max-w-5xl px-5 py-20 sm:px-8 sm:py-28">
                        <SectionHead eyebrow="The difference" title="Social media without the stress" text="Most businesses know they should post. Few have the time. Here is what changes." />
                        <div className="mt-14 grid gap-3">
                          <div className="hidden grid-cols-2 gap-3 px-2 text-xs font-semibold uppercase tracking-[0.18em] sm:grid"><span className="text-slate-500">Today</span><span className="text-blue-400">With GrowZen Social</span></div>
                          {problems.map((p) => (
                            <div key={p.before} className="grid gap-3 sm:grid-cols-2">
                              <div className="rounded-2xl border border-white/10 bg-white/[0.02] px-5 py-4 text-sm text-slate-400">{p.before}</div>
                              <div className="flex items-center gap-3 rounded-2xl border border-blue-400/25 bg-blue-500/[0.07] px-5 py-4 text-sm font-medium text-slate-100"><Check className="h-4 w-4 shrink-0 text-blue-400" />{p.after}</div>
                            </div>
                          ))}
          </div>
                        <div className="mt-10 text-center"><Link href="/contact?plan=social" className={cta}>Get a Social Plan <ArrowUpRight className="h-4 w-4" /></Link></div>
        </section>
        <section id="how-it-works" className="scroll-mt-8 border-y border-white/[0.07] bg-[#0c1424]">
          <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
            <SectionHead eyebrow="How it works" title="Three steps to a steady feed" text="You stay in control. We do the heavy lifting." />
            <ol className="mt-14 grid gap-4 md:grid-cols-3">
              {steps.map((step, i) => (
                <li key={step.title} className="rounded-3xl border border-white/10 bg-white/[0.03] p-7">
                  <div className="flex items-center justify-between"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-300"><step.icon className="h-5 w-5" /></span><span className="text-sm text-slate-600">0{i + 1}</span></div>
                  <h3 className="mt-6 text-lg font-semibold tracking-tight">{step.title}</h3>
                  <p className="mt-3 text-sm leading-7 text-slate-400">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="included" className="scroll-mt-8 mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
          <SectionHead eyebrow="What you get" title="Everything it takes to keep posting" text="No more blank-page Mondays." />
          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {included.map((item) => (
              <article key={item.title} className="rounded-3xl border border-white/10 bg-gradient-to-br from-white/[0.055] to-white/[0.015] p-7">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-300"><item.icon className="h-5 w-5" /></span>
                <h3 className="mt-6 text-lg font-semibold tracking-tight">{item.title}</h3>
                <p className="mt-3 text-sm leading-7 text-slate-400">{item.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="plans" className="scroll-mt-8 border-y border-white/[0.07] bg-[#0c1424]">
          <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
            <SectionHead eyebrow="Plans" title="Pick the amount of social you need" text="Tell us your channels and posting frequency. We confirm scope and price before any work begins." />
            <div className="mt-14 grid gap-5 lg:grid-cols-3">
              {plans.map((plan) => (
                <div key={plan.name} className={plan.highlight ? 'mk-panel flex flex-col rounded-3xl border border-blue-400/40 bg-gradient-to-br from-[#182555] to-[#101b2e] p-8 shadow-[0_0_60px_rgba(80,90,230,0.12)]' : 'flex flex-col rounded-3xl border border-white/10 bg-[#101b2e] p-8'}>
                  <div className="flex items-center justify-between"><h3 className="text-xl font-semibold">{plan.name}</h3>{plan.highlight && <span className="rounded-full bg-blue-500/20 px-3 py-1 text-[11px] font-semibold text-blue-200">Most popular</span>}</div>
                  <p className="mt-2 text-sm text-slate-400">{plan.who}</p>
                  <ul className="my-7 grid gap-3.5">{plan.items.map((item) => <li key={item} className="flex gap-3 text-sm text-slate-300"><Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />{item}</li>)}</ul>
                  <Link href="/contact?plan=social" className={`mt-auto ${plan.highlight ? cta : ctaOutline}`}>Get a quote <ArrowRight className="h-4 w-4" /></Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-8">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-400">Who it&apos;s for</p>
              <h2 className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">Built for people with a business to run</h2>
              <ul className="mt-6 grid gap-3.5">{audiences.map((a) => <li key={a} className="flex gap-3 text-sm leading-6 text-slate-300"><Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />{a}</li>)}</ul>
            </div>
            <div className="mk-panel rounded-3xl border border-blue-400/20 bg-gradient-to-br from-[#26206b] via-[#171d4a] to-[#12183a] p-8">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-300">Need more than social?</p>
              <h2 className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">Add startup growth services</h2>
              <p className="mt-4 text-sm leading-7 text-slate-300">For SaaS and AI startups, our Growth Sprint and Growth Engine add positioning, outreach, content, and conversion work on top of social.</p>
              <Link href="/#pricing" className="mt-7 inline-flex items-center gap-2 rounded-full bg-white px-6 py-3.5 text-sm font-semibold text-slate-950 transition hover:bg-blue-100">See growth services <ArrowUpRight className="h-4 w-4" /></Link>
            </div>
          </div>
        </section>

        <section id="faq" className="scroll-mt-8 border-t border-white/[0.07] bg-[#0c1424]">
          <div className="mx-auto max-w-3xl px-5 py-20 sm:px-8 sm:py-28">
            <SectionHead eyebrow="FAQ" title="Questions about GrowZen Social" />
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

        <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
          <div className="mk-panel relative overflow-hidden rounded-[2rem] border border-blue-400/20 bg-gradient-to-br from-[#26206b] via-[#171d4a] to-[#12183a] px-7 py-16 text-center sm:px-14 sm:py-20">
            <h2 className="mx-auto max-w-2xl text-3xl font-semibold tracking-tight sm:text-5xl">Ready for a social feed you never have to start from scratch?</h2>
            <p className="mx-auto mt-5 max-w-xl text-base leading-8 text-slate-300">Tell us about your business and we will recommend a plan.</p>
            <Link href="/contact?plan=social" className="mt-8 inline-flex items-center gap-2 rounded-full bg-white px-6 py-4 text-sm font-semibold text-slate-950 transition hover:bg-blue-100">Get a Social Plan <ArrowUpRight className="h-4 w-4" /></Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
