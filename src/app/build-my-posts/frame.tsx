import Link from 'next/link'
import { CountVisit } from '@/components/marketing/count-visit'
import { marketingFonts } from '@/components/marketing/fonts'
import s from '@/components/marketing/marketing.module.css'

/** The plain header and footer of the free plan pages. */
export function PlanFrame({ source, signIn = true, children }: { source?: string; signIn?: boolean; children: React.ReactNode }) {
  return (
    <div className={`${marketingFonts} ${s.root} flex min-h-screen flex-col bg-white`}>
      <CountVisit source={source} />
      <header className={s.navWrap} style={{ position: 'static' }}>
        <div className={`${s.container} ${s.nav}`}>
          <Link className={s.brand} href="/" aria-label="GrowZen AI home">
            <span className={s.brandMark}>G</span>
            <span>growzen<small>AI-POWERED GROWTH</small></span>
          </Link>
          {signIn
            ? <Link href="/auth/login?next=/dashboard/planner" className="text-sm font-semibold text-white hover:underline">Sign in</Link>
            : <Link href="/dashboard" className="text-sm font-semibold text-white hover:underline">Dashboard</Link>}
        </div>
      </header>
      {children}
      <footer className="mt-auto border-t px-5 py-6 text-center text-xs text-gray-500">
        <Link href="/privacy" className="underline underline-offset-2">Privacy Policy</Link>
        <span className="mx-2">·</span>
        <Link href="/contact" className="underline underline-offset-2">Contact us</Link>
      </footer>
    </div>
  )
}
