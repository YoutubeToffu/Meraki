import type { Metadata } from 'next'
import { SiteFooter, SiteHeader } from '@/components/marketing/site-shell'
import { formatDate } from '@/lib/blog'
import { PRIVACY_UPDATED, privacySections } from '@/lib/privacy'
import { SITE_EMAIL, SITE_NAME } from '@/lib/site'

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'What information GrowZen AI collects, how it is used, who it is shared with, and how Gmail access works.',
  alternates: { canonical: '/privacy' },
}

const linkClass = 'text-blue-400 underline underline-offset-4 hover:text-blue-300'

export default function PrivacyPage() {
  return (
    <div className="mk min-h-screen bg-[#070c18] text-white">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-5 py-16 sm:px-8 sm:py-24">
        <h1 className="text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">Privacy Policy</h1>
        <p className="mt-5 text-sm text-slate-400">
          Last updated <time dateTime={PRIVACY_UPDATED}>{formatDate(PRIVACY_UPDATED)}</time>
        </p>
        <p className="mt-10 text-lg leading-8 text-slate-300">
          {SITE_NAME} helps businesses find customers and follow up with them. This page explains what information we
          collect, why, and the choices you have. It covers growzenai.com and the {SITE_NAME} app.
        </p>

        {privacySections.map((section) => (
          <section key={section.id} id={section.id} className="mt-12 scroll-mt-28">
            <h2 className="text-2xl font-semibold tracking-tight">{section.heading}</h2>
            {section.paragraphs?.map((text) => (
              <p key={text} className="mt-4 text-base leading-8 text-slate-400">{text}</p>
            ))}
            {section.bullets && (
              <ul className="mt-5 space-y-3 text-base leading-7 text-slate-400">
                {section.bullets.map((bullet) => (
                  <li key={bullet.text} className="flex gap-3">
                    <span aria-hidden="true" className="mt-3 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-400" />
                    <span>
                      {bullet.label && <strong className="font-semibold text-slate-200">{bullet.label}: </strong>}
                      {bullet.text}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {section.closing && <p className="mt-5 text-base leading-8 text-slate-300">{section.closing}</p>}
            {section.links && (
              <ul className="mt-4 space-y-2 text-base leading-7">
                {section.links.map((link) => (
                  <li key={link.href}><a className={linkClass} href={link.href}>{link.label}</a></li>
                ))}
              </ul>
            )}
          </section>
        ))}

        <section id="contact" className="mt-12 scroll-mt-28">
          <h2 className="text-2xl font-semibold tracking-tight">Contact us</h2>
          <p className="mt-4 text-base leading-8 text-slate-400">
            For any question or request about your information, email{' '}
            <a className={linkClass} href={`mailto:${SITE_EMAIL}`}>{SITE_EMAIL}</a>.
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
