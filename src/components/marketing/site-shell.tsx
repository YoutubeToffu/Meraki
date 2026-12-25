import Link from 'next/link'
import { BUILD_POSTS } from '@/lib/planner/website-handover'
import { SITE_EMAIL } from '@/lib/site'
import { CountVisit } from './count-visit'
import { marketingFonts } from './fonts'
import s from './marketing.module.css'
import { SiteNav } from './site-nav'
import { ThemeToggle } from './theme-toggle'

const links = [
  { label: 'Free Posts', href: BUILD_POSTS },
  { label: 'Solutions', href: '/#solutions' },
  { label: 'How It Works', href: '/#approach' },
  { label: 'Who We Help', href: '/#industries' },
  { label: 'About', href: '/#about' },
  { label: 'Blog', href: '/blog' },
]

function Brand() {
  return (
    <Link className={s.brand} href="/" aria-label="GrowZen AI home">
      <span className={s.brandMark}>G</span>
      <span>growzen<small>AI-POWERED GROWTH</small></span>
    </Link>
  )
}

/** The home page has one fixed palette, so it hides the light/dark switch. */
export function SiteHeader({ themeToggle = true }: { themeToggle?: boolean }) {
  return (
    <header className={`${marketingFonts} ${s.root} ${s.navWrap}`}>
      <CountVisit />
      <div className={`${s.container} ${s.nav}`}>
        <Brand />
        <SiteNav links={links}>{themeToggle && <ThemeToggle />}</SiteNav>
      </div>
    </header>
  )
}

export function SiteFooter() {
  return (
    <footer className={`${marketingFonts} ${s.root} ${s.footer}`}>
      <div className={s.container}>
        <div className={s.footerGrid}>
          <div>
            <Brand />
            <p>Helping local and growing businesses attract customers, automate operations, and build smarter growth systems.</p>
          </div>
          <div>
            <h4>Explore</h4>
            <ul>{links.map((link) => <li key={link.label}><Link href={link.href}>{link.label}</Link></li>)}</ul>
          </div>
          <div>
            <h4>Solutions</h4>
            <ul>{['Digital Presence', 'AI Automation', 'Customer Growth', 'Growth Strategy'].map((label) => <li key={label}><Link href="/#solutions">{label}</Link></li>)}</ul>
          </div>
          <div>
            <h4>Get in touch</h4>
            <ul>
              <li><a href={`mailto:${SITE_EMAIL}`}>{SITE_EMAIL}</a></li>
              <li><Link href="/contact">Start a Conversation</Link></li>
              <li><Link href="/auth/login">Client sign in</Link></li>
            </ul>
          </div>
        </div>
        <div className={s.copyright}><span>&copy; {new Date().getFullYear()} GrowZen AI. All rights reserved.</span><Link href="/privacy">Privacy Policy</Link><span>Grow smarter. Grow faster.</span></div>
      </div>
    </footer>
  )
}
