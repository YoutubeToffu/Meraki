import type { Metadata } from 'next'
import { ArrowUpRight, Mail, MessageSquare, Sparkles } from 'lucide-react'
import { SiteFooter, SiteHeader } from '@/components/marketing/site-shell'
import { ConsultationForm } from './consultation-form'

export const metadata: Metadata = {
  title: 'Start Your Growth Sprint',
  description: 'Tell GrowZen AI about your product and growth goals, and explore a 30-Day Growth Sprint or ongoing Growth Engine.',
  alternates: { canonical: '/contact' },
}

export default function ContactPage({ searchParams }: { searchParams: { plan?: string } }) {
  return (
    <div className="mk min-h-screen bg-[#070c18] text-white">
      <SiteHeader />
      <main className="relative overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_15%_15%,rgba(55,83,195,0.2),transparent_40%)]" />
        <div className="relative mx-auto grid max-w-7xl gap-12 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-[0.8fr_1.2fr] lg:gap-24">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-400">Let&apos;s talk growth</p>
            <h1 className="mt-5 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">            Let&apos;s find your next customers.</h1>
                        <p className="mt-6 max-w-md text-base leading-8 text-slate-400">Tell us about your product and where growth feels stuck. We&apos;ll follow up to talk through whether a Growth Sprint or Growth Engine is the right fit.</p>
            <div className="mt-10 space-y-6 border-t border-white/10 pt-8">
              <div className="flex gap-4"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-300"><MessageSquare className="h-5 w-5" /></span><div><h2 className="text-sm font-semibold">A founder-to-founder conversation</h2><p className="mt-1 text-sm leading-6 text-slate-400">Share your product, market, and goals. No pressure and no guaranteed outcomes, just an honest view of what could work.</p></div></div>
              <div className="flex gap-4"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-300"><Sparkles className="h-5 w-5" /></span><div><h2 className="text-sm font-semibold">A clear next step</h2><p className="mt-1 text-sm leading-6 text-slate-400">We&apos;ll recommend the right scope and confirm pricing before any work begins.</p></div></div>
              <div className="flex gap-4"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-300"><Mail className="h-5 w-5" /></span><div><h2 className="text-sm font-semibold">Prefer email?</h2><a href="mailto:connect@growzenai.com" className="mt-1 inline-flex items-center gap-1 text-sm text-blue-300 hover:text-white">connect@growzenai.com <ArrowUpRight className="h-3.5 w-3.5" /></a></div></div>
            </div>
          </div>
          <div className="rounded-3xl border border-white/10 bg-[#101a2d] p-6 shadow-2xl sm:p-9">
            <h2 className="text-2xl font-semibold tracking-tight">            Start the conversation</h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">Complete the form and we&apos;ll get back to you to arrange a conversation.</p>
                        <ConsultationForm plan={searchParams.plan} />
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
