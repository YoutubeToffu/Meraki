import type { Metadata } from 'next'
import { ArrowUpRight, Mail, MessageSquare, Sparkles } from 'lucide-react'
import { SiteFooter, SiteHeader } from '@/components/marketing/site-shell'
import { ConsultationForm } from './consultation-form'

export const metadata: Metadata = {
  title: 'Book a Call',
  description: 'Tell GrowZen AI about your local business and where you would like to grow. We will talk through what to fix first and whether we are the right fit.',
  alternates: { canonical: '/contact' },
}

export default async function ContactPage(props: { searchParams: Promise<{ plan?: string; about?: string | string[] }> }) {
  const searchParams = await props.searchParams
  return (
    <div className="mk min-h-screen bg-[#070c18] text-white">
      <SiteHeader />
      <main className="relative overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_15%_15%,rgba(55,83,195,0.2),transparent_40%)]" />
        <div className="relative mx-auto grid max-w-7xl gap-12 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-[0.8fr_1.2fr] lg:gap-24">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-400">Book a call</p>
            <h1 className="mt-5 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">Let&apos;s find where you are losing customers.</h1>
            <p className="mt-6 max-w-md text-base leading-8 text-slate-400">Tell us a little about your business. We&apos;ll get back to you by email to arrange a time to talk.</p>
            <div className="mt-10 space-y-6 border-t border-white/10 pt-8">
              <div className="flex gap-4"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-300"><MessageSquare className="h-5 w-5" /></span><div><h2 className="text-sm font-semibold">A straightforward conversation</h2><p className="mt-1 text-sm leading-6 text-slate-400">We&apos;ll look at how customers find you today, what happens to your inquiries and what to fix first. No pressure.</p></div></div>
              <div className="flex gap-4"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-300"><Sparkles className="h-5 w-5" /></span><div><h2 className="text-sm font-semibold">A clear next step</h2><p className="mt-1 text-sm leading-6 text-slate-400">You&apos;ll know what we suggest and the exact price before any work begins.</p></div></div>
              <div className="flex gap-4"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-300"><Mail className="h-5 w-5" /></span><div><h2 className="text-sm font-semibold">Prefer email?</h2><a href="mailto:connect@growzenai.com" className="mt-1 inline-flex items-center gap-1 text-sm text-blue-300 hover:text-white">connect@growzenai.com <ArrowUpRight className="h-3.5 w-3.5" /></a></div></div>
            </div>
          </div>
          <div className="rounded-3xl border border-white/10 bg-[#101a2d] p-6 shadow-2xl sm:p-9">
            <h2 className="text-2xl font-semibold tracking-tight">Tell us about your business</h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">It takes about two minutes. All fields are required.</p>
            <ConsultationForm plan={searchParams.plan} about={typeof searchParams.about === 'string' ? searchParams.about : undefined} />
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
