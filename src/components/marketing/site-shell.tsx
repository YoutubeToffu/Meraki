import Link from 'next/link'
import { ArrowUpRight, Sparkles } from 'lucide-react'
import { ThemeToggle } from './theme-toggle'

const links = [
  { label: 'Solutions', href: '/#solutions' },
  { label: 'Growth Sprint', href: '/#sprint' },
  { label: 'Approach', href: '/#approach' },
  { label: 'Pricing', href: '/#pricing' },
  { label: 'FAQ', href: '/#faq' },
  { label: 'Blog', href: '/blog' },
]

const footerLinks = [{ label: 'Social', href: '/social' }, ...links]

export function SiteHeader() {
  return (
    <header className="relative z-20 border-b border-white/[0.08]">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-5 px-5 sm:px-8">
        <Link href="/" aria-label="GrowZen AI home" className="flex shrink-0 items-center gap-2.5 text-lg font-bold tracking-tight text-white">
          <span className="mk-white flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-400 to-indigo-600"><Sparkles className="h-5 w-5" /></span>
          GrowZen<span className="-ml-1.5 text-blue-400">AI</span>
        </Link>
        <nav aria-label="Main navigation" className="hidden items-center gap-8 lg:flex">
          {links.map((link) => <Link key={link.label} href={link.href} className="text-sm text-slate-400 transition hover:text-white">{link.label}</Link>)}
          <Link href="/contact" className="text-sm text-slate-400 transition hover:text-white">Contact</Link>
        </nav>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Link href="/contact" className="hidden rounded-full bg-white px-5 py-3 text-xs font-semibold text-slate-950 transition hover:bg-blue-100 sm:block">
            Get Started <span aria-hidden="true">&rarr;</span>
          </Link>
          <details className="group relative lg:hidden">
            <summary className="cursor-pointer list-none rounded-lg border border-white/15 px-3 py-2 text-sm text-white [&::-webkit-details-marker]:hidden">Menu</summary>
            <nav aria-label="Mobile navigation" className="absolute right-0 top-full mt-3 flex w-52 flex-col rounded-2xl border border-white/10 bg-[#111a2e] p-3 shadow-2xl">
              {links.map((link) => <Link key={link.label} href={link.href} className="rounded-lg px-3 py-2.5 text-sm text-slate-200 hover:bg-white/5">{link.label}</Link>)}
              <Link href="/contact" className="rounded-lg px-3 py-2.5 text-sm text-slate-200 hover:bg-white/5">Contact</Link>
              <Link href="/auth/login" className="rounded-lg px-3 py-2.5 text-sm text-slate-200 hover:bg-white/5">Client sign in</Link>
            </nav>
          </details>
        </div>
      </div>
    </header>
  )
}

export function SiteFooter() {
  return (
    <footer className="border-t border-white/10 bg-[#070c18]">
      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
        <div className="grid gap-10 md:grid-cols-[1fr_auto_auto] md:gap-24">
          <div>
            <Link href="/" className="flex items-center gap-2 text-lg font-bold text-white"><Sparkles className="h-5 w-5 text-blue-400" /> GrowZen AI</Link>
            <p className="mt-4 max-w-xs text-sm leading-6 text-slate-400">The AI growth partner for SaaS startups. Build. Launch. Grow.</p>
            <a href="mailto:connect@growzenai.com" className="mt-5 inline-flex items-center gap-1 text-sm text-blue-300 hover:text-white">connect@growzenai.com <ArrowUpRight className="h-3.5 w-3.5" /></a>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Explore</p>
            <div className="mt-4 grid gap-3">{footerLinks.map((link) => <Link key={link.label} href={link.href} className="text-sm text-slate-400 hover:text-white">{link.label}</Link>)}</div>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Connect</p>
            <div className="mt-4 grid gap-3">
              <Link href="/contact" className="text-sm text-slate-400 hover:text-white">Book a conversation</Link>
              <Link href="/auth/login" className="text-sm text-slate-400 hover:text-white">Client sign in</Link>
            </div>
          </div>
        </div>
        <div className="mt-12 border-t border-white/10 pt-6 text-xs text-slate-500">&copy; {new Date().getFullYear()} GrowZen AI. All rights reserved.</div>
      </div>
    </footer>
  )
}
